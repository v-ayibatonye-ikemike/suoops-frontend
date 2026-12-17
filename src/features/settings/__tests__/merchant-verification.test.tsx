import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import { apiClient } from "@/api/client";
import type { MerchantVerificationStatus } from "@/api/merchant-verification";
import { MerchantVerificationSection } from "../merchant-verification-section";
import { CollectionCapacity } from "../collection-capacity";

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
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  return user;
}
describe("Paid merchant verification", () => {
  it("distinguishes per-order and remaining capacity without rounding away a kobo", () => {
    const data = { ...current, remaining_collection_kobo: 149999 };
    const view = render(<CollectionCapacity data={data} amount={150000} />);
    expect(screen.getByText("₦1,499.99")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Not enough capacity");
    view.rerender(<CollectionCapacity data={data} amount={149999} />);
    expect(screen.queryByRole("alert")).toBeNull();
    view.rerender(<CollectionCapacity data={data} amount={20000001} />);
    expect(screen.getByRole("alert")).toHaveTextContent("per-order limit");
  });
  beforeEach(() => {
    vi.resetAllMocks();
    current = {
      tier: "basic", order_limit_naira: 200000, held_limit_naira: 500000,
      available: true, cac_available: true, business_verified: true, registered_name: "Owner Biz",
      profile_name: "Owner Person", profile_business: "Owner Biz", business_matches: true,
      cac_fee_kobo: 5000, identity_fee_kobo: 30000, status: "not_started", reference: null,
      eligible: false, crypto_available: false, reserved_kobo: 0, charged_kobo: 0,
      verification_url: null, message: "Business authority and payout ownership are reviewed separately.",
    };
    vi.mocked(apiClient.get).mockImplementation(async () => ({ data: { ...current } }));
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ...current } });
  });
  it("offers personal verification without CAC, not business approval", async () => {
    current.business_matches = current.business_verified = false;
    setup();
    const user = await fill();
    await user.click(screen.getByRole("button", { name: /Start identity/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/start",
      expect.objectContaining({ identity_only: true })));
  });
  it("distinguishes identity limits from business access and prevents duplicate fees", async () => {
    Object.assign(current, { tier: "identity", business_verified: false, status: "approved",
      order_limit_naira: 400000, held_limit_naira: 1000000 });
    setup();
    expect(await screen.findByText(/400,000.*1,000,000/)).toBeInTheDocument();
    expect(screen.getByText("Verified Seller")).toBeVisible();
    expect(screen.queryByText("Verified Business")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
  });
  it("blocks identity fees when the profile differs from CAC", async () => {
    current.cac_mismatch = true;
    current.business_verified = false;
    current.business_matches = false;
    current.profile_business = "Other Biz";
    setup();
    await fill();
    expect(screen.getByRole("alert")).toHaveTextContent("must match the CAC name");
    expect(screen.queryByText(/CAC registration confirmed/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("CAC registration number")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start identity/ })).toBeDisabled();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("does not offer or charge identity checks before provider activation", async () => {
    current.available = false;
    setup();
    expect(await screen.findByText(/temporarily unavailable/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.queryByText(/crypto|fastcac|ninja/i)).not.toBeInTheDocument();
  });
  it("authorizes only the selected quoted CAC check without a separate checkbox", async () => {
    current.business_verified = false;
    setup();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /Verify business/ });
    expect(button).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "CAC registration number" }), "RC1234567");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
    await user.click(button);
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/cac", {
      rc_number: "RC1234567", consent: true, expected_fee_kobo: 5000,
    }));
    expect(screen.getByText(/does not verify ownership or VAT/)).toBeInTheDocument();
  });
  it.each(["missing", "stale", "inactive"])("does not ask for a paid CAC recheck when registry status is %s", async (registryStatus) => {
    Object.assign(current, {
      business_verified: true, registered_name: "Example Ltd",
      registered_rc: "RC1234567", cac_registry_status: registryStatus, status: "review",
    });
    setup();
    expect(await screen.findByText("CAC registration confirmed: Example Ltd.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recheck CAC status" })).not.toBeInTheDocument();
    expect(screen.queryByText(/active FastCAC result|registration is inactive/)).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("reserves the quoted fee explicitly and keeps BVN and selfie collection on the provider page", async () => {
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
    expect(screen.getByText(/BVN, face and liveness check/)).toBeInTheDocument();
    expect(screen.getByText(/Enter your BVN only on the identity provider/)).toBeInTheDocument();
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
  it("refreshes an existing attempt once and explains the provider review", async () => {
    Object.assign(current, { status: "pending", reference: "existing", reserved_kobo: 30000 });
    vi.mocked(apiClient.post).mockImplementation(async () => {
      Object.assign(current, { status: "review", provider_review: true, reserved_kobo: 0, charged_kobo: 30000 });
      return { data: { ...current } };
    });
    setup();
    expect(await screen.findByText(/Your submission is complete/)).toBeVisible();
    expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/refresh");
    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /Start identity|Cancel unfinished/ })).toBeNull();
  });
  it("submits existing identity for business review without another paid start", async () => {
    Object.assign(current, { status: "approved", reference: "existing", identity_on_file: true,
      business_payout_pending: true, can_resubmit_business: true, bank_linked: true, business_bank_matches: true });
    setup();
    expect(await screen.findByText(/No new identity fee/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Start identity/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Submit for business review/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/merchant-verification/business-review",
      { reference: "existing", consent: true }));
  });
  it("shows failed fee-loading explicitly and never guesses a price", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("Offline"));
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load verification availability or fees.");
    expect(screen.queryByRole("button", { name: /Start identity/ })).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
