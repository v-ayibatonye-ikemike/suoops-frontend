import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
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

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("../order-message-thread", () => ({ OrderMessageThread: () => null }));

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

import { apiClient } from "@/api/client";
import { InvoiceDetailPanel } from "../invoice-detail";
import { useInvoiceDetail } from "../use-invoice-detail";
import { useUpdateInvoiceStatus } from "../use-update-invoice-status";

const mockUseInvoiceDetail = vi.mocked(useInvoiceDetail);
const mockUseUpdateInvoiceStatus = vi.mocked(useUpdateInvoiceStatus);

type InvoiceDetail = components["schemas"]["InvoiceOutDetailed"] & { payment_reference?: string | null; channel?: string | null };

type ApiRoutes = { escrow?: unknown; onlineEnabled?: boolean };
function mockApi({ escrow = null, onlineEnabled = true }: ApiRoutes = {}) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
    if (url.startsWith("/inventory/storefront/orders/")) return { data: { escrow } };
    if (url === "/invoices/online-payments-status") return { data: { enabled: onlineEnabled, has_bank_details: true } };
    throw new Error(`unmocked ${url}`);
  });
}

function showInvoice(data: Partial<InvoiceDetail>) {
  mockUseInvoiceDetail.mockReturnValue({
    data: { invoice_id: "INV-100", amount: "5000", status: "pending", pdf_url: null, lines: [], ...data },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useInvoiceDetail>);
}

describe("InvoiceDetailPanel", () => {
  beforeEach(() => {
    mockApi();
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

    expect(screen.getByText("Bank transfer")).toBeVisible();
    expect(screen.queryByText("Checkout & payout")).not.toBeInTheDocument();
    expect(screen.getByText(/Customer says they sent ₦5,000/)).toBeVisible();

    const markPaidButton = screen.getByRole("button", {
      name: /confirm payment/i,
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
      variables: "paid",
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);

    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Only the invoice creator or business admin can update the status",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Invoice ID: INV-100");
    expect(within(screen.getByRole("alert")).getByRole("link", { name: "Contact support" })).toHaveAttribute(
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

  it("shows online checkout details instead of manual actions", async () => {
    mockApi({
      onlineEnabled: false,
      escrow: {
        status: "pending", held: false, release_due_at: null, confirmed_at: null, delivered_at: null,
        delivery_proof_note: null, delivery_proof_url: null, held_for_review: false, gross_naira: 5000,
        payout_naira: 4900, customer_name: null, customer_phone: null, dispatched_at: null,
        dispatch_tracking: null, dispatch_note: null, dispatch_carrier: null, dispatch_eta: null,
        dispatch_proof_url: null, dispatch_tracking_url: null, delivery_status: null,
        delivery_status_label: null, delivery_status_at: null, delivery_courier: null,
        delivery_service_type: null, delivery_dropoff_station: null, requires_delivery: false,
      },
    });
    showInvoice({ online_fee_kobo: 10000, payment_reference: "SUO-9", customer: { name: "Ada Obi", phone: "08031234567" } });
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);

    expect(screen.getByLabelText("Invoice status: Awaiting online payment")).toBeVisible();
    expect(screen.getByText("Online checkout")).toBeVisible();
    expect(screen.getByText(/Customer pays online\. We confirm automatically\./)).toBeVisible();
    expect(screen.getByText("SuoOps fee ₦100 is deducted only when paid.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /mark as paid/i })).not.toBeInTheDocument();
    expect(screen.queryByText("SUO-9")).not.toBeInTheDocument();
    expect(screen.queryByText("Part payments")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /share payment link/i })).toHaveAttribute(
      "href", expect.stringContaining("https://wa.me/2348031234567?text="),
    );
    expect(screen.getByRole("heading", { name: "Checkout & payout" })).toBeVisible();
    expect(await screen.findByText("Created with online checkout on. Customers pay through the link.")).toBeVisible();
    expect(await screen.findByText(/You get ₦4,900/)).toBeVisible();
    expect(screen.getByText(/You'll be paid your full amount/)).toBeVisible();
  });

  it("disables cancel and explains why when the server blocks it", async () => {
    showInvoice({ online_fee_kobo: 10000, cancel_block_reason: "Checkout is unresolved." });
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    await userEvent.click(screen.getByText("More actions"));
    expect(screen.getByRole("button", { name: "Cancel invoice" })).toBeDisabled();
    expect(screen.getByText(/Checkout is unresolved\./)).toBeVisible();
    expect(screen.getByRole("link", { name: "Contact support" })).toHaveAttribute("href", "https://support.suoops.com");
  });

  it("explains the fee and shows a cancel error once, inline", async () => {
    const mutate = vi.fn();
    mockUseUpdateInvoiceStatus.mockReturnValue({
      mutate, isPending: false, isError: true, error: new Error("x"), variables: "cancelled",
    } as unknown as ReturnType<typeof useUpdateInvoiceStatus>);
    showInvoice({});
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    expect(mockUseUpdateInvoiceStatus).toHaveBeenCalledWith("INV-100", { toastErrors: false });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.getByText(/SuoOps invoice fee was charged when you issued it and isn't refunded/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Cancel invoice" }));
    expect(mutate).toHaveBeenCalledWith("cancelled");
  });

  it("hides empty sections", async () => {
    showInvoice({ due_date: null, notes: null, created_at: "2025-10-17T10:00:00Z" });
    renderWithClient(<InvoiceDetailPanel invoiceId="INV-100" />);
    await waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(screen.queryByText("Items")).not.toBeInTheDocument();
    expect(screen.queryByText("Notes")).not.toBeInTheDocument();
    expect(screen.queryByText(/Due/)).not.toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
    expect(screen.queryByText(/No line items/)).not.toBeInTheDocument();
    expect(screen.queryByText("Profit & costs")).not.toBeInTheDocument();
    expect(screen.queryByText(/Keep the status in sync/)).not.toBeInTheDocument();
  });
});
