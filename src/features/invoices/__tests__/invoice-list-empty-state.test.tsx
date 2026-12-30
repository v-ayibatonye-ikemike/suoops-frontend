import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InvoiceListWithDetail } from "../invoice-list-with-detail";
import { useInvoices } from "../use-invoices";

const openInvoiceDrawer = vi.fn();
const location = vi.hoisted(() => ({ query: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(location.query),
}));

vi.mock("../invoice-detail", () => ({ InvoiceDetailPanel: () => null }));

vi.mock("../use-invoices", () => ({
  useInvoices: vi.fn(),
}));

vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({
    open: openInvoiceDrawer,
    close: vi.fn(),
  }),
}));

vi.mock("@/features/dashboard/whatsapp-quick-create", () => ({
  WhatsAppQuickCreate: ({
    children,
  }: {
    children: (props: {
      onClick: () => void;
      href: string;
      target: string;
      rel: string;
    }) => React.ReactNode;
  }) =>
    children({
      onClick: vi.fn(),
      href: "https://wa.me/2348106865807",
      target: "_blank",
      rel: "noopener noreferrer",
    }),
}));

const mockUseInvoices = vi.mocked(useInvoices);

describe("InvoiceListWithDetail empty state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    location.query = "";
    mockUseInvoices.mockReturnValue({
      data: {
        items: [],
        total: 0,
        skip: 0,
        limit: 50,
        has_more: false,
        status_counts: {
          all: 0,
          pending: 0,
          awaiting_confirmation: 0,
          paid: 0,
        },
      },
      isLoading: false,
      error: null,
      isFetching: false,
    } as unknown as ReturnType<typeof useInvoices>);
  });

  it("offers the existing web drawer first and WhatsApp second", async () => {
    const user = userEvent.setup();
    render(<InvoiceListWithDetail />);

    const createButton = screen.getByRole("button", {
      name: /create invoice/i,
    });
    expect(
      screen.getByRole("link", { name: /use whatsapp/i }),
    ).toHaveAttribute("href", "https://wa.me/2348106865807");

    await user.click(createButton);
    expect(openInvoiceDrawer).toHaveBeenCalledOnce();
  });

  it("applies assistant status and date filters to the server query", async () => {
    location.query = "status=unpaid&start_date=2026-09-01&end_date=2026-09-30";
    const view = render(<InvoiceListWithDetail />);
    expect(mockUseInvoices).toHaveBeenLastCalledWith(0, 50, {
      status: "unpaid", search: "", start_date: "2026-09-01", end_date: "2026-09-30",
    });
    expect(screen.getByLabelText("From date")).toHaveValue("2026-09-01");
    expect(screen.getByLabelText("To date")).toHaveValue("2026-09-30");
    location.query = "status=paid";
    view.rerender(<InvoiceListWithDetail />);
    await waitFor(() => expect(mockUseInvoices).toHaveBeenLastCalledWith(0, 50, {
      status: "paid", search: "", start_date: "", end_date: "",
    }));
  });

  function withInvoices(counts: { pending: number; awaiting_confirmation: number; paid: number }) {
    const all = counts.pending + counts.awaiting_confirmation + counts.paid;
    const paid = { invoice_id: "INV-1", amount: "5000", currency: "NGN", status: "paid", pdf_url: null, invoice_type: "revenue" };
    const unpaid = { ...paid, invoice_id: "INV-2", status: "pending" };
    mockUseInvoices.mockImplementation((_skip, _limit, params) => {
      const items = params?.status === "all" ? [paid, ...(counts.pending ? [unpaid] : [])]
        : params?.status === "paid" ? [paid]
          : ["unpaid", "pending"].includes(params?.status ?? "") && counts.pending ? [unpaid] : [];
      return {
        data: { items, total: items.length, skip: 0, limit: 50, has_more: false, status_counts: { all, ...counts } },
        isLoading: false, error: null, isFetching: false,
      } as unknown as ReturnType<typeof useInvoices>;
    });
  }

  it("never opens on an empty chip when invoices exist", async () => {
    withInvoices({ pending: 0, awaiting_confirmation: 0, paid: 166 });
    render(<InvoiceListWithDetail />);
    await waitFor(() => expect(screen.getByRole("button", { name: "All (166)" })).toHaveAttribute("aria-pressed", "true"));
    expect(screen.queryByText(/No invoices match/)).not.toBeInTheDocument();
    expect(screen.getByText("INV-1")).toBeVisible();
  });

  it("starts on Unpaid when there is money to chase", () => {
    withInvoices({ pending: 2, awaiting_confirmation: 0, paid: 5 });
    render(<InvoiceListWithDetail />);
    expect(screen.getByRole("button", { name: "Unpaid (2)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("INV-2")).toBeVisible();
  });

  it("explains an empty chosen filter with counts and a way back", async () => {
    const user = userEvent.setup();
    withInvoices({ pending: 2, awaiting_confirmation: 0, paid: 5 });
    render(<InvoiceListWithDetail />);
    await user.click(screen.getByRole("button", { name: "To confirm (0)" }));
    expect(screen.getByText(/Nothing to confirm right now/)).toBeVisible();
    expect(screen.getByText("7 invoices in total · 2 unpaid · 5 paid")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show all (7)" }));
    expect(screen.getByRole("button", { name: "All (7)" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps date filters behind a toggle until asked for", async () => {
    const user = userEvent.setup();
    render(<InvoiceListWithDetail />);
    const toggle = screen.getByRole("button", { name: "Filter by date" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Hide date filter" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("From date")).toHaveClass("w-full", "min-w-0");
  });
});
