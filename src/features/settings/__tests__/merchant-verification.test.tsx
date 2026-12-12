import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import { apiClient } from "@/api/client";
import type { MerchantVerificationStatus } from "@/api/merchant-verification";
import { MerchantVerificationSection } from "../merchant-verification-section";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));
let current: MerchantVerificationStatus;
function setup() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={cache}><MerchantVerificationSection /></QueryClientProvider>);
}
async function fill() {
  const user = userEvent.setup();
  await user.type(await screen.findByRole("textbox", { name: "Legal first name" }), "Owner");
  await user.type(screen.getByRole("textbox", { name: "Legal last name" }), "Person");
  await user.click(screen.getByRole("checkbox"));
  return user;
}
describe("Paid merchant verification", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    current = {
      available: true, cac_available: true, business_verified: true, registered_name: "Owner Biz",
      cac_fee_kobo: 5000, identity_fee_kobo: 30000, status: "not_started", reference: null,
      eligible: false, crypto_available: false, reserved_kobo: 0, charged_kobo: 0,
      verification_url: null, message: "Business authority and payout ownership are reviewed separately.",
    };
    vi.mocked(apiClient.get).mockImplementation(async () => ({ data: { ...current } }));
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ...current } });
  });
  it("does not offer or charge identity checks before provider activation", async () => {
    current.available = false;
    setup();
    expect(await screen.findByText(/awaiting provider activation/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.getByText(/Crypto is not available yet/)).toBeInTheDocument();
  });
  it("requires consent and the server CAC quote without claiming ownership or VAT", async () => {
    current.business_verified = false;
    setup();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /Verify business/ });
    expect(button).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "CAC registration number" }), "RC1234567");
    await user.click(screen.getByRole("checkbox"));
    await user.click(button);
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/cac", {
      rc_number: "RC1234567", consent: true, expected_fee_kobo: 5000,
    }));
    expect(screen.getByText(/does not verify ownership or VAT/)).toBeInTheDocument();
  });
  it("reserves the quoted fee explicitly and never asks for NIN or a selfie in SuoOps", async () => {
    setup();
    const button = await screen.findByRole("button", { name: /Start identity/ });
    expect(button).toBeDisabled();
    const user = await fill();
    await user.click(button);
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/start", {
      first_name: "Owner", last_name: "Person", consent: true, expected_fee_kobo: 30000,
      reference: expect.stringMatching(/^[0-9a-f-]{36}$/),
    }));
    expect(screen.getAllByRole("textbox")).toHaveLength(2);
    expect(screen.getByText(/including no-match results/)).toBeInTheDocument();
  });
  it("keeps the same request reference after an uncertain network response", async () => {
    vi.mocked(apiClient.post).mockRejectedValue({ response: { data: { detail: "Status unconfirmed. Refresh first." } } });
    setup();
    const user = await fill();
    const button = screen.getByRole("button", { name: /Start identity/ });
    await user.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Status unconfirmed. Refresh first."));
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiClient.post).mock.calls[0][1]).toEqual(vi.mocked(apiClient.post).mock.calls[1][1]);
  });
  it("distinguishes a reservation from a charge and supports resuming/cancelling", async () => {
    current.status = "pending";
    current.reserved_kobo = 30000;
    current.verification_url = "https://www.ninja.ng/kyc/?t=fixture";
    setup();
    expect(await screen.findByRole("link", { name: /Continue identity/ })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/Fee reserved:/)).toHaveTextContent(/Fee charged for this identity attempt:.*0\.00/);
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Cancel unfinished/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/cancel"));
  });
  it("does not confuse completed personal identity with approved business authority", async () => {
    current.status = "review";
    current.charged_kobo = 30000;
    setup();
    expect(await screen.findByText(/SuoOps must confirm your authority/)).toBeInTheDocument();
    expect(screen.queryByText(/Merchant verification approved/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
  });
  it("shows failed fee-loading explicitly and never guesses a price", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("Offline"));
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load verification availability or fees.");
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("automatically updates card availability without a reload or payment mutation", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      current.eligible = true;
      current.status = "approved";
      current.international_payments = {
        ready: false, available: false, state: "identity_activation_required",
        message: "Waiting for live Ninja identity readiness.",
      };
      setup();
      expect(await screen.findByText(/International cards activate automatically/)).toBeInTheDocument();
      current.international_payments = {
        ready: true, available: true, state: "ready",
        message: "International card payments activate automatically for verified merchants.",
      };
      await act(async () => { vi.advanceTimersByTime(60_000); });
      expect(await screen.findByText(/Merchant verification approved. International card payments are available/))
        .toBeInTheDocument();
      expect(apiClient.post).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
  it("does not claim cards are available from merchant approval alone", async () => {
    current.eligible = true;
    current.status = "approved";
    current.international_payments = {
      ready: false, available: false, state: "paused",
      message: "International card payments are paused by the platform.",
    };
    setup();
    expect(await screen.findByText(/International card payments are paused/)).toBeInTheDocument();
    expect(screen.queryByText(/International card payments are available/)).not.toBeInTheDocument();
  });
  it("requires the merchant to enable online payments even when the platform is ready", async () => {
    current.eligible = true;
    current.status = "approved";
    current.international_payments = {
      ready: true, available: false, state: "ready", message: "Platform ready.",
    };
    setup();
    expect(await screen.findByText(/Enable online payments to accept international cards/)).toBeInTheDocument();
    expect(screen.queryByText(/International card payments are available/)).not.toBeInTheDocument();
  });
});
