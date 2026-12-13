import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TaxProfilePage from "../../../../app/(dashboard)/dashboard/tax/profile/page";
import TaxPage from "../../../../app/(dashboard)/dashboard/tax/page";
import { apiClient } from "@/api/client";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => ({ formatWhole: (n: number) => `₦${n}` }) }));

const registration = {
  tin: "1234567890123", tin_verified: true, vat_registered: false, business_type: "mixed",
  withholding_vat_applies: false, cac_verified: true, cac_registered_name: "Market Ltd", rc_number: "RC123",
};
const report = {
  id: 42, period_label: "November", pit_amount: 120, is_cit_eligible: false, cit_amount: 567,
  start_date: "2026-11-01", end_date: "2026-11-30", total_expenses: 15,
};

function setup(page = <TaxProfilePage />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(apiClient.get).mockImplementation(async url => {
    if (url === "/tax/profile") return { data: { registration } };
    if (url === "/tax/compliance") return { data: { business_size: "small", compliance_score: 100 } };
    if (url === "/expenses/") return { data: [] };
    if (url === "/tax/reports/42/download") return { data: { pdf_url: "https://example.com/tax.pdf" } };
    throw new Error("Unexpected request");
  });
  vi.mocked(apiClient.post).mockResolvedValue({ data: report });
});
afterEach(() => { vi.restoreAllMocks(); });

describe("Shared tax profile", () => {
  it("shows saved CAC details and sends verification to Settings without a new lookup", async () => {
    setup();
    expect(await screen.findByText(/Market Ltd · RC123/)).toBeVisible();
    expect(screen.getByRole("link", { name: /verification in Settings/ })).toHaveAttribute("href", "/dashboard/settings#verification");
    expect(apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Save/ })).toBeDisabled();
  });

  it("does not infer VAT or retain a verification badge for an edited legacy TIN", async () => {
    const user = setup();
    const input = await screen.findByLabelText("Tax ID or legacy TIN");
    expect(screen.getByText(/Previously verified/)).toBeVisible();
    await user.clear(input);
    await user.type(input, "12345678-0001");
    expect(screen.queryByText(/Previously verified/)).toBeNull();
    expect(screen.getByText(/A valid Tax ID alone/)).toBeVisible();
    expect(screen.getByRole("link", { name: /Validate separately/ })).toHaveAttribute("href", "https://www.nrs.gov.ng/taxpayer-services/taxpayer-validation");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/tax/profile", expect.objectContaining({
      tin: "12345678-0001", vat_registered: false,
    })));
  });

  it("saves VAT rules separately and retains edits after a failed save", async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error("Offline"));
    const user = setup();
    await user.selectOptions(await screen.findByLabelText("VAT status"), "registered");
    await user.selectOptions(screen.getByLabelText("Apply VAT to"), "selected");
    await user.click(screen.getByLabelText("Withholding VAT applies"));
    await user.type(screen.getByLabelText("VAT registration number"), "ABC123");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not save/);
    expect(screen.getByLabelText("VAT registration number")).toHaveValue("ABC123");
    expect(apiClient.post).toHaveBeenCalledWith("/tax/profile", expect.objectContaining({
      vat_registered: true, vat_registration_number: "ABC123", withholding_vat_applies: true, vat_apply_to: "selected",
    }));
  });

  it("retries missing profile data without presenting a guessed status", async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Offline"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "Retry tax profile" }));
    expect(await screen.findByLabelText("VAT status")).toHaveValue("not_registered");
  });
});

describe("Tax overview", () => {
  it("distinguishes readiness from compliance and respects report eligibility and dates", async () => {
    setup(<TaxPage />);
    expect(await screen.findByText(/not a tax bill/)).toBeVisible();
    expect(screen.getByText(/do not confirm tax compliance/)).toBeVisible();
    expect(screen.queryByText(/100%|₦567/)).toBeNull();
    expect(screen.getByRole("link", { name: "Tax profile" })).toHaveAttribute("href", "/dashboard/tax/profile");
    expect(screen.getByRole("link", { name: "Manage expenses" })).toHaveAttribute("href", "/dashboard/expenses");
    expect(await screen.findByText(/No expenses recorded/)).toBeVisible();
    expect(apiClient.get).toHaveBeenCalledWith("/expenses/", { params: {
      start_date: report.start_date, end_date: report.end_date, limit: 200,
    } });
  });

  it("regenerates prior months while retaining basis and dropping weekly parameters", async () => {
    const user = setup(<TaxPage />);
    await user.selectOptions(screen.getByLabelText("Tax report period"), "week");
    await user.click(screen.getByRole("button", { name: "All invoices" }));
    await user.click(screen.getByText("Report history"));
    const now = new Date();
    const past = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    await user.click(screen.getByRole("button", { name: past.toLocaleString("en", { month: "short", year: "numeric" }) }));
    expect(apiClient.post).toHaveBeenLastCalledWith("/tax/reports/generate", null, { params: {
      basis: "all", period_type: "month", force: true, year: past.getFullYear(), month: past.getMonth() + 1,
    } });
  });

  it("requires confirmation and offers a fallback PDF link", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const user = setup(<TaxPage />);
    await screen.findByText(/not a tax bill/);
    const button = screen.getByRole("button", { name: "Download report" });
    await user.click(button);
    expect(apiClient.get).not.toHaveBeenCalledWith("/tax/reports/42/download");
    await user.click(button);
    expect(await screen.findByRole("link", { name: /Open PDF/ })).toHaveAttribute("href", "https://example.com/tax.pdf");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledOnce();
  });
});
