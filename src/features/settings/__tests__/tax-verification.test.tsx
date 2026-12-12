import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";

import TaxProfileSettings from "../../../../app/(dashboard)/dashboard/tax/tax-profile-settings";
import { apiClient } from "@/api/client";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const tin = "1234567890123";
let registered: boolean;
let available: boolean;
let pricesFail: boolean;
let charged: number;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><TaxProfileSettings /></QueryClientProvider>);
}

async function expand() {
  const user = userEvent.setup();
  setup();
  await user.click(await screen.findByRole("button", { name: /Tax Profile/ }));
  return user;
}

describe("FastCAC registration-record lookup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    registered = false;
    available = true;
    pricesFail = false;
    charged = 5000;
    vi.mocked(apiClient.get).mockImplementation(async (url) => {
      if (url === "/tax/profile/verification-options") {
        if (pricesFail) throw new Error("Offline");
        return { data: { provider: "FastCAC", tin: { available: false, fee_kobo: null }, cac: { available, fee_kobo: 5000 } } };
      }
      return { data: {
        user_id: 1, business_size: "small", is_small_business: true,
        registration: { tin, tin_verified: registered, vat_registered: false, vat_number: null,
          firs_registered: false, firs_merchant_id: null, business_type: "mixed", vat_apply_to: "all",
          withholding_vat_applies: false, rc_number: null, cac_verified: false },
        tax_rates: {}, classification: { annual_turnover: 0, fixed_assets: 0, meets_small_criteria: true },
        tax_benefits: {},
      } };
    });
    vi.mocked(apiClient.post).mockImplementation(async () => ({ data: {
      verified: true, verification_status: "verified", charged_kobo: charged,
      message: charged ? "CAC registration record found via FastCAC." : "CAC registration already verified. No charge.",
    } }));
  });

  it("uses the approved server price and requires explicit registration consent", async () => {
    const user = await expand();
    const button = screen.getByRole("button", { name: "Verify" });
    expect(button).toBeDisabled();
    expect(screen.getByText("₦50.00 to verify")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("13-digit Tax ID or legacy TIN")).toHaveValue(tin);
    await user.type(screen.getByPlaceholderText("e.g. RC1234567"), "RC1234567");
    await user.click(screen.getByRole("checkbox", { name: /I am authorised/ }));
    await user.click(button);
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/tax/profile/verify-cac", {
      rc_number: "RC1234567", consent: true, expected_fee_kobo: 5000,
    }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("₦50.00 charged")));
  });

  it("does not claim another charge on an idempotent response", async () => {
    charged = 0;
    const user = await expand();
    await user.type(screen.getByPlaceholderText("e.g. RC1234567"), "RC1234567");
    await user.click(screen.getByRole("checkbox", { name: /I am authorised/ }));
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("CAC registration already verified. No charge."));
  });

  it("submits CAC registration with consent and its own quoted fee", async () => {
    const user = await expand();
    await user.type(screen.getByPlaceholderText("e.g. RC1234567"), "RC1234567");
    await user.click(screen.getByRole("checkbox", { name: /I am authorised/ }));
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/tax/profile/verify-cac", {
      rc_number: "RC1234567", consent: true, expected_fee_kobo: 5000,
    }));
  });

  it("does not offer paid TIN checks or infer VAT from a Tax ID", async () => {
    const user = await expand();
    const input = screen.getByPlaceholderText("13-digit Tax ID or legacy TIN");
    await user.clear(input);
    await user.type(input, "9876543210123");
    await user.click(screen.getByRole("checkbox", { name: /I am authorised/ }));
    expect(screen.queryByRole("button", { name: "Verify TIN" })).not.toBeInTheDocument();
    expect(screen.getByText(/A valid Tax ID alone does not establish VAT liability/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Validate separately on NRS" })).toHaveAttribute(
      "href", "https://www.nrs.gov.ng/taxpayer-services/taxpayer-validation",
    );
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("supports entering and saving a legacy hyphenated TIN", async () => {
    const user = await expand();
    const input = screen.getByPlaceholderText("13-digit Tax ID or legacy TIN");
    await user.clear(input);
    await user.type(input, "12345678-0001");
    expect(input).toHaveValue("12345678-0001");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/tax/profile", expect.objectContaining({ tin: "12345678-0001" })));
  });

  it("blocks paid checks when the provider is unavailable", async () => {
    available = false;
    const user = await expand();
    expect(screen.getByText(/FastCAC registration lookup is not available yet/)).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("e.g. RC1234567"), "RC1234567");
    await user.click(screen.getByRole("checkbox", { name: /I am authorised/ }));
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("surfaces quote errors and offers retry without enabling a check", async () => {
    pricesFail = true;
    const user = await expand();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load verification prices");
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
    pricesFail = false;
    await user.click(screen.getByRole("button", { name: "Retry verification prices" }));
    expect(await screen.findByText("₦50.00 to verify")).toBeInTheDocument();
  });

  it("preserves historical verification badges without another check", async () => {
    registered = true;
    await expand();
    expect(screen.getByText(/Previously verified Tax ID retained/)).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("requires fresh consent after the registration number changes", async () => {
    const user = await expand();
    const input = screen.getByPlaceholderText("e.g. RC1234567");
    await user.type(input, "RC1234567");
    const consent = screen.getByRole("checkbox", { name: /I am authorised/ });
    await user.click(consent);
    expect(consent).toBeChecked();
    await user.type(input, "8");
    expect(consent).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
  });
});
