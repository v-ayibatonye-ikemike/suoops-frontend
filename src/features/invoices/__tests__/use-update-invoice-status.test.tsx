import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "react-hot-toast";

import { apiClient } from "@/api/client";
import { useUpdateInvoiceStatus } from "../use-update-invoice-status";

vi.mock("@/api/client", () => ({ apiClient: { patch: vi.fn() } }));
vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

function setup(invoiceId: string | null = "INV-100") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(["invoice", "INV-100"], { invoice_id: "INV-100", status: "pending" });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    client,
    ...renderHook(({ id }) => useUpdateInvoiceStatus(id), {
      wrapper,
      initialProps: { id: invoiceId },
    }),
  };
}

describe("useUpdateInvoiceStatus", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    { detail: "Only the invoice creator or business admin can update the status" },
    { detail: { message: "Only the invoice creator or business admin can update the status" } },
    { error: { message: "Only the invoice creator or business admin can update the status" } },
  ])("shows the server explanation for %j", async (data) => {
    vi.mocked(apiClient.patch).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data },
    });
    const { result, client } = setup();
    act(() => result.current.mutate("paid"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith(
      "Only the invoice creator or business admin can update the status",
    );
    expect(client.getQueryData(["invoice", "INV-100"])).toMatchObject({ status: "pending" });
  });

  it("does not display paid until the server confirms it", async () => {
    let complete!: (value: { data: { invoice_id: string; status: string } }) => void;
    vi.mocked(apiClient.patch).mockImplementation(
      () => new Promise((resolve) => { complete = resolve; }),
    );
    const { result, client } = setup();
    client.setQueryData(["cash-position"], { cash_collected_today: 0 });
    client.setQueryData(["customer-insights", 100], { customers: [] });
    act(() => result.current.mutate("paid"));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalled());
    expect(client.getQueryData(["invoice", "INV-100"])).toMatchObject({ status: "pending" });
    expect(toast.success).not.toHaveBeenCalled();
    expect(client.getQueryState(["cash-position"])?.isInvalidated).toBe(false);
    await act(async () => complete({ data: { invoice_id: "INV-100", status: "paid" } }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(["invoice", "INV-100"])).toMatchObject({ status: "paid" });
    expect(apiClient.patch).toHaveBeenCalledWith("/invoices/INV-100", { status: "paid" });
    expect(toast.success).toHaveBeenCalledWith("Status updated to paid");
    expect(client.getQueryState(["cash-position"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["customer-insights", 100])?.isInvalidated).toBe(true);
  });

  it("gives recovery guidance when there is no server explanation", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("Network Error"));
    const { result } = setup();
    act(() => result.current.mutate("paid"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Refresh the invoice"));
  });

  it("clears the previous invoice's error when the selection changes", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("Network Error"));
    const { result, rerender } = setup();
    act(() => result.current.mutate("paid"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    rerender({ id: "INV-200" });
    await waitFor(() => expect(result.current.isError).toBe(false));
  });

  it("does not send an update when no invoice is selected", async () => {
    const { result } = setup(null);
    act(() => result.current.mutate("paid"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(apiClient.patch).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
