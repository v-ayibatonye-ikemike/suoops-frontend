import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillingSuccessPage from "../../../app/(dashboard)/dashboard/billing/success/page";

const state = vi.hoisted(() => ({
  reference: "INVPACK-test",
  getStatus: vi.fn(),
  conversion: vi.fn(),
  push: vi.fn(),
  open: vi.fn(),
}));

vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({ open: state.open }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.reference ? { reference: state.reference } : {}),
  useRouter: () => ({ push: state.push }),
}));
vi.mock("@/api/subscription", () => ({
  getWalletTopupStatus: state.getStatus,
}));
vi.mock("@/lib/gtag-events", () => ({
  trackPurchaseConversion: state.conversion,
}));

function setup(cachedSuccess = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0, gcTime: 0 } },
  });
  if (cachedSuccess) {
    client.setQueryData(["walletTopupStatus", state.reference], {
      reference: state.reference,
      status: "success",
    });
  }
  render(
    <QueryClientProvider client={client}>
      <BillingSuccessPage />
    </QueryClientProvider>,
  );
  return client;
}

describe("Wallet top-up confirmation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.reference = "INVPACK-test";
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("does not claim success after two seconds without confirmation", async () => {
    vi.useFakeTimers();
    state.getStatus.mockReturnValue(new Promise(() => {}));
    setup();
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(state.getStatus).toHaveBeenCalledWith("INVPACK-test");
    expect(screen.queryByText("Purchase Successful!")).not.toBeInTheDocument();
    expect(state.conversion).not.toHaveBeenCalled();
  });

  it("shows success only after durable settlement and refreshes the wallet", async () => {
    state.getStatus.mockResolvedValue({ reference: state.reference, status: "success" });
    const client = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    expect(await screen.findByText("Purchase Successful!")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create Invoice" }));
    expect(state.open).toHaveBeenCalledOnce();
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["currentUser"] }));
    expect(state.conversion).toHaveBeenCalledTimes(1);
  });

  it("rechecks a cached success before displaying a current payment result", () => {
    state.getStatus.mockReturnValue(new Promise(() => {}));
    setup(true);
    expect(screen.queryByText("Purchase Successful!")).not.toBeInTheDocument();
    expect(state.conversion).not.toHaveBeenCalled();
  });

  it("keeps an uncredited payment pending and warns against paying twice", async () => {
    state.getStatus.mockResolvedValue({ reference: state.reference, status: "pending" });
    setup();
    expect(await screen.findByText(/Awaiting confirmation for INVPACK-test/)).toBeInTheDocument();
    expect(screen.getByText(/do not pay again/i)).toBeInTheDocument();
    expect(screen.queryByText("Purchase Successful!")).not.toBeInTheDocument();
    expect(state.conversion).not.toHaveBeenCalled();
  });

  it.each(["failed", "cancelled", "refunded"])("does not claim a %s payment was credited", async (status) => {
    state.getStatus.mockResolvedValue({ reference: state.reference, status });
    setup();
    expect(await screen.findByText("Payment Not Confirmed")).toBeInTheDocument();
    expect(screen.getByText(/Reference: INVPACK-test/)).toBeInTheDocument();
    expect(state.conversion).not.toHaveBeenCalled();
  });

  it("rechecks the same payment after a network error, without starting another charge", async () => {
    state.getStatus.mockRejectedValue(new Error("Network unavailable"));
    setup();
    expect(await screen.findByText("Payment Not Confirmed")).toBeInTheDocument();
    state.getStatus.mockResolvedValue({ reference: state.reference, status: "success" });
    fireEvent.click(screen.getByRole("button", { name: "Check payment again" }));
    expect(await screen.findByText("Purchase Successful!")).toBeInTheDocument();
    expect(state.push).not.toHaveBeenCalled();
  });

  it("does not verify a missing reference", () => {
    state.reference = "";
    setup();
    expect(screen.getByText("Payment Not Confirmed")).toBeInTheDocument();
    expect(state.getStatus).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Check payment again" })).toBeDisabled();
  });
});
