import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBankDetails, requestBankChangeOtp, updateBankDetails } from "@/api/bank-details";
import { BankDetailsRequiredGate } from "../bank-details-required-gate";

const role = vi.hoisted(() => ({ loading: false, error: null as Error | null, isAdmin: true, refresh: vi.fn() }));
vi.mock("@/features/settings/use-team-role", () => ({ useTeamRole: () => role }));
vi.mock("@/api/bank-details", () => ({
  getBankDetails: vi.fn(), requestBankChangeOtp: vi.fn(), updateBankDetails: vi.fn(),
}));

const ready = {
  bank_name: "Access Bank", account_number: "0123456789", account_name: "Test business",
  business_name: null, is_configured: true,
};

function setup(user?: Partial<typeof ready>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (user) client.setQueryData(["bankDetails"], user);
  render(<QueryClientProvider client={client}>
    <BankDetailsRequiredGate><p>Invoice creation form</p></BankDetailsRequiredGate>
  </QueryClientProvider>);
  return client;
}

function fillBank() {
  fireEvent.change(screen.getByLabelText(/Bank name/), { target: { value: ready.bank_name } });
  fireEvent.change(screen.getByLabelText(/Account number/), { target: { value: ready.account_number } });
  fireEvent.change(screen.getByLabelText(/Account name/), { target: { value: ready.account_name } });
}

describe("Invoice-step bank requirement", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    role.loading = false;
    role.error = null;
    role.isAdmin = true;
    sessionStorage.clear();
    vi.mocked(getBankDetails).mockResolvedValue(ready);
    vi.mocked(requestBankChangeOtp).mockResolvedValue({ detail: "Code sent" });
  });

  it("checks readiness before exposing invoice creation", () => {
    vi.mocked(getBankDetails).mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toHaveTextContent("Checking");
    expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
  });

  it.each(["bank_name", "account_number", "account_name"] as const)(
    "requires %s even if an old session deferred bank setup", (field) => {
      sessionStorage.setItem("bank-details-gate-deferred", "true");
      setup({ ...ready, [field]: "" });
      expect(screen.getByRole("heading", { name: "Add bank details before invoicing" })).toBeVisible();
      expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /later/ })).not.toBeInTheDocument();
    },
  );

  it("allows invoice creation when all payment-instruction fields are present", () => {
    setup(ready);
    expect(screen.getByText("Invoice creation form")).toBeVisible();
    expect(requestBankChangeOtp).not.toHaveBeenCalled();
  });

  it("fails closed on lookup errors and permits an explicit retry", async () => {
    vi.mocked(getBankDetails).mockRejectedValueOnce(new Error("offline"));
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not check your bank details");
    expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry bank details" }));
    expect(await screen.findByText("Invoice creation form")).toBeVisible();
  });

  it("requires owner confirmation and confirmed saved bank details before showing the invoice", async () => {
    vi.mocked(updateBankDetails).mockResolvedValue({ ...ready, business_name: null, is_configured: true });
    const client = setup({});
    client.setQueryData(["activationState"], { bank_details_ready: false });
    fillBank();
    fireEvent.click(screen.getByRole("button", { name: "Send confirmation code" }));
    await screen.findByLabelText(/Confirmation code/);
    expect(requestBankChangeOtp).toHaveBeenCalledOnce();
    expect(updateBankDetails).not.toHaveBeenCalled();
    expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Confirmation code/), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm & Start Invoicing" }));
    expect(await screen.findByText("Invoice creation form")).toBeVisible();
    expect(updateBankDetails).toHaveBeenCalledWith({
      bank_name: ready.bank_name, account_number: ready.account_number,
      account_name: ready.account_name, otp: "123456",
    });
    expect(client.getQueryState(["activationState"])?.isInvalidated).toBe(true);
  });

  it("surfaces confirmation failures without exposing invoice creation", async () => {
    vi.mocked(updateBankDetails).mockRejectedValue(new Error("offline"));
    setup({});
    fillBank();
    fireEvent.click(screen.getByRole("button", { name: "Send confirmation code" }));
    fireEvent.change(await screen.findByLabelText(/Confirmation code/), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm & Start Invoicing" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Failed to save bank details"));
    expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
  });

  it("uses the invoice API's owner-bank check for members instead of asking for their personal bank", () => {
    role.isAdmin = false;
    setup();
    expect(screen.getByText("Invoice creation form")).toBeVisible();
    expect(getBankDetails).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Send confirmation code" })).not.toBeInTheDocument();
  });

  it("does not default to owner bank-edit permissions after a role lookup failure", () => {
    role.error = new Error("offline");
    setup();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not check invoice permissions");
    expect(screen.queryByText("Invoice creation form")).not.toBeInTheDocument();
    expect(getBankDetails).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retry invoice permissions" }));
    expect(role.refresh).toHaveBeenCalledOnce();
  });
});
