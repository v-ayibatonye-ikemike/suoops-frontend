import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import type { components } from "@/api/types";

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

vi.mock("../use-invoice-detail", () => ({
  useInvoiceDetail: vi.fn(),
}));

vi.mock("../invoice-whatsapp-delivery", () => ({
  InvoiceWhatsAppDelivery: ({ invoiceId }: { invoiceId: string }) => (
    <div data-testid="whatsapp-delivery">{invoiceId}</div>
  ),
}));

vi.mock("../use-update-invoice-status", () => ({
  useUpdateInvoiceStatus: vi.fn(),
  getInvoiceStatusErrorMessage: vi.fn(() => "Only the invoice creator or business admin can update the status"),
}));

vi.mock("@/hooks/use-currency", () => ({
  useCurrency: () => ({
    currency: "NGN",
    symbol: "₦",
    exchangeRate: null,
    rateDescription: "",
    convert: (v: number) => v,
    formatAmount: (v: number) => `₦${v.toLocaleString()}`,
    formatCompact: (v: number) => `₦${v.toLocaleString()}`,
    formatWhole: (v: number) => `₦${v.toLocaleString()}`,
  }),
}));

import { InvoiceDetailPanel } from "../invoice-detail";
import { useInvoiceDetail } from "../use-invoice-detail";
import { useUpdateInvoiceStatus } from "../use-update-invoice-status";

const mockUseInvoiceDetail = vi.mocked(useInvoiceDetail);
const mockUseUpdateInvoiceStatus = vi.mocked(useUpdateInvoiceStatus);

type InvoiceDetail = components["schemas"]["InvoiceOutDetailed"] & { payment_reference?: string | null };

describe("InvoiceDetailPanel", () => {
  beforeEach(() => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mockUseInvoiceDetail.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useInvoiceDetail>);

    mockUseUpdateInvoiceStatus.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("returns null when no invoice is selected", () => {
    const { container } = renderWithClient(<InvoiceDetailPanel invoiceId={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders invoice metadata and updates status", async () => {
    const invoice: InvoiceDetail = {
      invoice_id: "INV-100",
      amount: "5000",
      status: "awaiting_confirmation",
      payment_reference: "SUO-0034",
      pdf_url: null,
      created_at: "2025-10-17T10:00:00Z",
      due_date: null,
      discount_amount: null,
      customer: { name: "Detail Customer", phone: "+2347000000000" },
      lines: [
        {
          id: 1,
          description: "Consulting",
          quantity: 2,
          unit_price: "2500",
        },
      ],
    };

    mockUseInvoiceDetail.mockReturnValue({
      data: invoice,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useInvoiceDetail>);

    const mutate = vi.fn();
    mockUseUpdateInvoiceStatus.mockReturnValue({
      mutate,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);

    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);

    expect(screen.getByText(/Invoice INV-100/)).toBeInTheDocument();
    expect(screen.getByTestId("whatsapp-delivery")).toHaveTextContent("INV-100");
    expect(screen.getByText(/Consulting/)).toBeInTheDocument();
    expect(screen.getByText("SUO-0034")).toBeVisible();
    expect(screen.getByText(/look for it in your bank transfer descriptions/)).toBeVisible();

    const markPaidButton = screen.getByRole("button", {
      name: /mark as paid/i,
    });
    await userEvent.click(markPaidButton);

    expect(mutate).toHaveBeenCalledWith("paid");
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("received the full"));
  });

  it("keeps the failure explanation and recovery actions visible", async () => {
    const refetch = vi.fn();
    mockUseInvoiceDetail.mockReturnValue({
      data: {
        invoice_id: "INV-100",
        amount: "5000",
        status: "pending",
        created_at: "2025-10-17T10:00:00Z",
        customer: { name: "Detail Customer", phone: "+2347000000000" },
        lines: [],
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch,
    } as unknown as ReturnType<typeof useInvoiceDetail>);
    mockUseUpdateInvoiceStatus.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      isError: true,
      error: new Error("Failed request"),
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);

    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Only the invoice creator or business admin can update the status",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Invoice ID: INV-100");
    expect(screen.getByRole("link", { name: "Contact support" })).toHaveAttribute(
      "href", "https://support.suoops.com",
    );
    await userEvent.click(screen.getByRole("button", { name: "Refresh invoice" }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /mark as paid/i })).toBeEnabled();
  });

  it("does not record payment when the merchant cancels receipt confirmation", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    mockUseInvoiceDetail.mockReturnValue({
      data: {
        invoice_id: "INV-100",
        amount: "1140000",
        status: "pending",
        customer: { name: "Customer" },
        lines: [],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useInvoiceDetail>);
    const mutate = vi.fn();
    mockUseUpdateInvoiceStatus.mockReturnValue({
      mutate, isPending: false,
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    await userEvent.click(screen.getByRole("button", { name: /mark as paid/i }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("1,140,000"));
    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows paid bookkeeping and a separate pending review", () => {
    mockUseInvoiceDetail.mockReturnValue({
      data: {
        invoice_id: "INV-100",
        amount: "1140000",
        status: "paid",
        payment_review_status: "pending",
        customer: { name: "Customer" },
        lines: [],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useInvoiceDetail>);
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    expect(screen.getByLabelText("Invoice status: Paid - SuoOps review pending")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Your invoice stays paid in your business records");
    expect(screen.queryByRole("button", { name: /mark as paid/i })).not.toBeInTheDocument();
  });
});
