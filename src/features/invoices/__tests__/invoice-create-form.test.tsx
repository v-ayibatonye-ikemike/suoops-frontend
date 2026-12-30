import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InvoiceCreateForm } from "../invoice-create-form";
import { apiClient } from "@/api/client";
import type { InvoiceCreatePayload } from "../use-create-invoice";
import { NewInvoiceProvider, useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import type { AssistantInvoiceDraft } from "@/api/web-assistant";
import type { InterpretedInvoice } from "../invoice-interpretation";

const { mutateAsync, interpretInvoice } = vi.hoisted(() => ({
  mutateAsync: vi.fn<(payload: InvoiceCreatePayload) => Promise<{ pdf_url: null }>>(),
  interpretInvoice: vi.fn(),
}));

vi.mock("../invoice-interpretation", () => ({ interpretInvoice }));
const profile = vi.hoisted(() => ({ usdt_invoice_enabled: false }));
vi.mock("@tanstack/react-query", async importOriginal => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: () => ({ data: profile }),
}));
vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("../use-create-invoice", () => ({
  useCreateInvoice: () => ({ mutateAsync, isPending: false }),
}));
const wallet = vi.hoisted(() => ({ balance: undefined as number | undefined, online: false, paid: 0 }));
vi.mock("../use-invoice-quota", () => ({
  useInvoiceQuota: () => ({
    data: { can_create: !wallet.online, online_invoice_billing: wallet.online, paid_this_month: wallet.paid, invoice_balance: 46, current_plan: "FREE", wallet_balance_kobo: wallet.balance },
    isLoading: false,
  }),
}));
vi.mock("@/features/inventory", () => ({
  useProducts: () => ({ data: { products: [] } }),
}));
vi.mock("@/hooks/use-currency", () => ({
  useCurrency: () => ({ exchangeRate: 1500 }),
}));
vi.mock("../../settings/plan-selection-modal", () => ({
  PlanSelectionModal: () => null,
}));
vi.mock("@/features/dashboard/whatsapp-quick-create", () => ({
  WhatsAppQuickCreate: () => <span>WhatsApp shortcut</span>,
}));
vi.mock("@/features/dashboard/bank-details-required-gate", () => ({
  BankDetailsRequiredGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("../quick-sale-form", () => ({ QuickSaleForm: () => null }));

let invoiceDrawer: ReturnType<typeof useNewInvoiceDrawer>;
function InvoiceActions() {
  invoiceDrawer = useNewInvoiceDrawer();
  return <button onClick={invoiceDrawer.open}>New invoice</button>;
}

const assistantDraft: AssistantInvoiceDraft = {
  customer_name: "Ada",
  currency: "NGN",
  lines: [{ description: "Design", quantity: 1, unit_price: 50000 }],
};

const interpretedDraft: InterpretedInvoice = {
  draft: {
    customer_name: "Ada",
    customer_phone: "+2348162088344",
    customer_email: "ada@example.test",
    currency: "NGN",
    due_date: "2027-01-15",
    lines: [{ description: "Shirts", quantity: 4, unit_price: "1500.25", line_total: "6001.00" }],
    total: "6001.00",
  },
  ambiguities: [],
  missing_fields: [],
  guidance: ["Review before creating. Nothing saved or sent."],
};

async function prepareDescription() {
  fireEvent.change(screen.getByRole("textbox", { name: "Invoice description" }), {
    target: { value: "Invoice Ada, 4 shirts for 6001" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
  await screen.findByText("Draft total: NGN 6001.00");
}

describe("Naira invoices", () => {
  it("uses paid volume for wallet eligibility and online proceeds", () => {
    wallet.paid = 15;
    wallet.balance = 10_000;
    try {
      const { rerender } = render(<InvoiceCreateForm />);
      line(0, "Service", "100000");
      expect(screen.getByText("Wallet fee: ₦100.00")).toBeVisible();
      expect(screen.getByText(/You'll be charged ₦100.00 when you create this invoice .*cancelling later doesn't refund it/)).toBeVisible();
      expect(screen.queryByText("Top up to cover the invoice fee.")).toBeNull();
      wallet.online = true;
      rerender(<InvoiceCreateForm />);
      expect(screen.getByText(/fee on payment: ₦750.00 \(0.75%/)).toBeVisible();
      expect(screen.getByText(/You receive ₦99,250.00/)).toBeVisible();
      expect(screen.getByText("Cancelling it after you create it costs the ₦100.00 wallet fee.")).toBeVisible();
    } finally {
      wallet.paid = 0;
      wallet.online = false;
      wallet.balance = undefined;
    }
  });

  it("discloses 1% only on success and permits an empty wallet", () => {
    wallet.online = true;
    wallet.balance = 0;
    try {
      render(<InvoiceCreateForm />);
      line(0, "Shoe", "1500");
      expect(screen.getByText(/Wallet charge: ₦0.00/)).toBeVisible();
      expect(screen.getByText(/fee on payment: ₦50.00/)).toBeVisible();
      expect(screen.getByText(/You receive ₦1,450.00/)).toBeVisible();
      expect(screen.queryByText(/Insufficient wallet/)).toBeNull();
      line(0, "Shoe", "500000");
      expect(screen.getByText(/fee on payment: ₦1,000.00/)).toBeVisible();
      line(0, "Shoe", "1000000");
      expect(screen.getByText(/fee on payment: ₦2,000.00/)).toBeVisible();
    } finally {
      wallet.online = false;
      wallet.balance = undefined;
    }
  });

  it("previews the current invoice without sending or including wallet fees", () => {
    mutateAsync.mockClear();
    render(<InvoiceCreateForm />);
    line(0, "Shoe", "750.25", "2");
    fireEvent.click(screen.getByText("Preview invoice"));
    const preview = screen.getByRole("article", { name: "Draft invoice" });
    expect(preview).toHaveTextContent("Shoe");
    expect(preview).toHaveTextContent("₦1,500.50");
    expect(preview).not.toHaveTextContent("Wallet");
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("never offers foreign prices even for a crypto-enabled merchant", () => {
    mutateAsync.mockReset().mockResolvedValue({ pdf_url: null });
    profile.usdt_invoice_enabled = true;
    render(<InvoiceCreateForm initialDraft={{ ...assistantDraft, currency: "USD" }} />);
    expect(screen.queryByRole("button", { name: /USD|USDT/ })).toBeNull();
    expect(screen.getByText(/Dollar prices were not converted/)).toBeInTheDocument();
    expect(screen.getByLabelText("Unit Price (₦)")).toHaveValue(null);
    expect(mutateAsync).not.toHaveBeenCalled();
    profile.usdt_invoice_enabled = false;
  });
});

describe("International NGN calculator", () => {
  const data = { gross_kobo: 103029, processor_kobo: 0, platform_kobo: 3000, net_kobo: 100029 };
  function openCalculator(quantity = 1) {
    render(<InvoiceCreateForm initialDraft={assistantDraft} />);
    fireEvent.change(screen.getByLabelText("Qty"), { target: { value: String(quantity) } });
    fireEvent.click(screen.getByText(/International card calculator/));
    const input = screen.getByLabelText(/Target after fees/);
    fireEvent.change(input, { target: { value: "1000.29" } });
    return input;
  }
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset().mockResolvedValue({ data });
    mutateAsync.mockReset().mockResolvedValue({ pdf_url: null });
  });

  it("only applies a reviewed gross price and submits it through the normal form", async () => {
    openCalculator();
    fireEvent.click(screen.getByText("Calculate price"));
    const apply = await screen.findByText("Apply recommended price");
    expect(apiClient.get).toHaveBeenCalledWith("/invoices/international-quote", { params: { target_kobo: 100029 } });
    expect(screen.queryByLabelText(/American Express/)).toBeNull();
    expect(screen.queryByText("Processor fee")).toBeNull();
    expect(screen.getByText(/Paystack adds its processing fee/)).toBeVisible();
    expect(screen.getByLabelText("Unit Price (₦)")).toHaveValue(50000);
    fireEvent.click(apply);
    expect(screen.getByLabelText("Unit Price (₦)")).toHaveValue(1030.29);
    expect(mutateAsync).not.toHaveBeenCalled();
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({ amount: 1030.29, lines: [{ description: "Design", unit_price: 1030.29 }] });
  });

  it("rejects a quote that includes processing even if the arithmetic balances", async () => {
    openCalculator();
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { ...data, gross_kobo: 110029, processor_kobo: 7000 } });
    fireEvent.click(screen.getByText("Calculate price"));
    expect(await screen.findByText(/Could not get a valid quote/)).toBeVisible();
    expect(screen.queryByText("Apply recommended price")).toBeNull();
  });

  it("rejects fractional kobo, stale responses and inconsistent fees", async () => {
    const input = openCalculator();
    fireEvent.change(input, { target: { value: "1.001" } });
    expect(screen.getByText("Calculate price")).toBeDisabled();
    fireEvent.change(input, { target: { value: "1000.29" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.change(input, { target: { value: "1000.28" } });
    await act(async () => {});
    expect(screen.queryByText("Apply recommended price")).toBeNull();
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { ...data, net_kobo: 100030 } });
    fireEvent.click(screen.getByText("Calculate price"));
    expect(apiClient.get).toHaveBeenLastCalledWith("/invoices/international-quote", { params: { target_kobo: 100028 } });
    expect(await screen.findByText(/Could not get a valid quote/)).toBeVisible();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("does not overwrite multiple units or reuse a quote after line edits", async () => {
    openCalculator(2);
    fireEvent.click(screen.getByText("Calculate price"));
    expect(await screen.findByText(/Adjust prices manually/)).toBeVisible();
    expect(screen.queryByText("Apply recommended price")).toBeNull();
    fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "1" } });
    expect(screen.queryByText("Recommended price")).toBeNull();
  });
});

describe("Described invoice integration", () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue({ pdf_url: null });
    interpretInvoice.mockReset().mockResolvedValue(interpretedDraft);
  });

  it("prefills empty native fields and submits only the normal reviewed form", async () => {
    render(<InvoiceCreateForm />);
    await prepareDescription();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Use draft in empty fields" }));
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Ada");
    expect(screen.getByRole("textbox", { name: "Customer phone" })).toHaveValue("+2348162088344");
    expect(screen.getByRole("textbox", { name: "Customer email" })).toHaveValue("ada@example.test");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("Shirts");
    expect(screen.getByRole("spinbutton", { name: "Qty" })).toHaveValue(4);
    expect(screen.getByRole("spinbutton", { name: "Unit Price (₦)" })).toHaveValue(1500.25);
    expect(mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Reviewed shirts" } });
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({
      customer_name: "Ada",
      due_date: "2027-01-15",
      amount: 6001,
      lines: [{ description: "Reviewed shirts", quantity: 4, unit_price: 1500.25 }],
    });
    expect(screen.getByRole("textbox", { name: "Invoice description" })).toHaveValue("");
    expect(screen.queryByText("Draft total: NGN 6001.00")).not.toBeInTheDocument();
  });

  it("preserves edits made while interpretation is pending, including complete manual item rows", async () => {
    let resolve!: (draft: InterpretedInvoice) => void;
    interpretInvoice.mockReturnValue(new Promise<InterpretedInvoice>((done) => { resolve = done; }));
    setup();
    fireEvent.change(screen.getByRole("textbox", { name: "Invoice description" }), {
      target: { value: "Invoice Ada 4 shirts for 6001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Customer name" }), { target: { value: "Manual buyer" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Customer phone" }), { target: { value: "08012345678" } });
    line(0, "Manual item", "1250", "2");
    await act(async () => resolve(interpretedDraft));
    fireEvent.click(screen.getByRole("button", { name: "Use draft in empty fields" }));
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Manual buyer");
    expect(screen.getByRole("textbox", { name: "Customer phone" })).toHaveValue("08012345678");
    expect(screen.getByRole("textbox", { name: "Customer email" })).toHaveValue("ada@example.test");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("Manual item");
    expect(screen.getByRole("spinbutton", { name: "Qty" })).toHaveValue(2);
    expect(screen.getByRole("spinbutton", { name: "Unit Price (₦)" })).toHaveValue(1250);
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("keeps existing details when the interpretation is partial and still requires normal validation", async () => {
    interpretInvoice.mockResolvedValue({
      ...interpretedDraft,
      draft: {
        ...interpretedDraft.draft,
        customer_name: null, customer_phone: null, customer_email: null, due_date: null,
        lines: [{ description: "Shirts", quantity: 4, unit_price: null, line_total: null }],
        total: null,
      },
      missing_fields: ["customer_name", "lines.0.unit_price"],
    });
    setup();
    fireEvent.change(screen.getByRole("textbox", { name: "Invoice description" }), { target: { value: "4 shirts" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
    fireEvent.click(await screen.findByRole("button", { name: "Use draft in empty fields" }));
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("  Buyer  ");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("Shirts");
    expect(screen.getByRole("spinbutton", { name: "Unit Price (₦)" })).toHaveValue(null);
    submit();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/price must be greater than 0/);
  });
});

describe("Assistant invoice drawer integration", () => {
  beforeEach(() => { mutateAsync.mockClear(); });

  it("reviews assistant details without submitting, protects edits and clears the next normal form", () => {
    render(<NewInvoiceProvider><InvoiceActions /></NewInvoiceProvider>);
    act(() => { invoiceDrawer.openDraft(assistantDraft); });
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Ada");
    expect(screen.getByPlaceholderText("0.00")).toHaveValue(50000);
    expect(screen.queryByText("WhatsApp shortcut")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Walk-in sale (paid)" })).not.toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.change(screen.getByRole("textbox", { name: "Customer name" }), { target: { value: "Reviewed Ada" } });
    act(() => { expect(invoiceDrawer.openDraft({ ...assistantDraft, customer_name: "Other" })).toBe(false); });
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Reviewed Ada");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.body.style.overflow).not.toBe("hidden");
    fireEvent.click(screen.getByRole("button", { name: "New invoice" }));
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("");
    expect(screen.getByText("WhatsApp shortcut")).toBeVisible();
    expect(screen.getByRole("button", { name: "Walk-in sale (paid)" })).toBeVisible();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("accepts only one assistant draft when open requests share a render batch", () => {
    render(<NewInvoiceProvider><InvoiceActions /></NewInvoiceProvider>);
    const accepted: boolean[] = [];
    act(() => {
      accepted.push(invoiceDrawer.openDraft(assistantDraft));
      accepted.push(invoiceDrawer.openDraft({ ...assistantDraft, customer_name: "Other" }));
    });
    expect(accepted).toEqual([true, false]);
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Ada");
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});

function setup() {
  render(<InvoiceCreateForm />);
  fireEvent.change(screen.getByRole("textbox", { name: "Customer name" }), { target: { value: "  Buyer  " } });
}

function line(index: number, description: string, price: string, quantity = "1") {
  fireEvent.change(screen.getAllByPlaceholderText("What are you charging for?")[index], {
    target: { value: description },
  });
  fireEvent.change(screen.getAllByPlaceholderText("0.00")[index], { target: { value: price } });
  fireEvent.change(screen.getAllByPlaceholderText("1")[index], { target: { value: quantity } });
}

function submit() {
  const form = screen.getByRole("button", { name: /Create invoice/ }).closest("form");
  if (!form) throw new Error("Invoice form not found");
  fireEvent.submit(form);
}

describe("Invoice creation line consistency", () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue({ pdf_url: null });
  });

  it("does not present the wallet balance as remaining invoices", () => {
    setup();
    expect(screen.queryByText(/invoices? remaining/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create invoice" })).toBeEnabled();
  });

  it.each([9999, 10000])("checks the specific fee against %i kobo", balance => {
    wallet.balance = balance;
    try {
      setup();
      line(0, "Service", "50000");
      expect(Boolean(screen.queryByText("Top up to cover the invoice fee."))).toBe(balance < 10000);
      expect(screen.queryByText(/View Plans|46 invoices/i)).toBeNull();
    } finally {
      wallet.balance = undefined;
    }
  });

  it.each([["5000", "50.00"], ["50000", "100.00"], ["100000", "200.00"],
    ["10000000", "200.00"]])("shows the manual fee before saving %s", (price, expected) => {
    setup();
    line(0, "Service", price);
    expect(screen.getByText(`Wallet fee: ₦${expected}`)).toBeVisible();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("shows where the invoice will go before saving", () => {
    setup();
    const summary = screen.getByRole("region", { name: "Delivery summary" });
    expect(summary).toHaveTextContent("Save without sending");
    fireEvent.change(screen.getByLabelText("Customer email"), { target: { value: "buyer@example.test" } });
    expect(summary).toHaveTextContent("Email: buyer@example.test");
    expect(summary).not.toHaveTextContent("Save without sending");
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("guards repeated submissions and keeps input after an uncertain response", async () => {
    mutateAsync.mockRejectedValueOnce(new Error("Network Error"));
    setup();
    line(0, "Cake", "5000");
    submit();
    submit();
    expect(mutateAsync).toHaveBeenCalledOnce();
    expect(await screen.findByRole("alert")).toHaveTextContent("Check invoice history");
    expect(screen.getByPlaceholderText("What are you charging for?")).toHaveValue("Cake");
  });

  it("sends the customer's WhatsApp number in the web invoice payload", async () => {
    setup();
    line(0, "Cake", "5000");
    fireEvent.change(screen.getByRole("textbox", { name: "Customer phone" }), {
      target: { value: " +2348111000002 " },
    });
    expect(screen.getByRole("button", { name: "Create invoice & send for payment" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Delivery summary" })).toHaveTextContent("WhatsApp: +2348111000002");
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0].customer_phone).toBe("+2348111000002");
  });

  it("preserves priced rows without descriptions instead of silently dropping them", async () => {
    setup();
    line(0, "  Design  ", "100");
    fireEvent.click(screen.getByRole("button", { name: "Add line" }));
    line(1, "", "50", "2");
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({
      customer_name: "Buyer",
      amount: 200,
      lines: [
        { description: "Design", quantity: 1, unit_price: 100 },
        { description: "Item", quantity: 2, unit_price: 50 },
      ],
    });
  });

  it("retains quantity and unit price for a single unnamed line", async () => {
    setup();
    line(0, "", "100", "2");
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0].lines).toEqual([
      { description: "Item", quantity: 2, unit_price: 100, product_id: null },
    ]);
  });

  it.each(["0", "-1", "1.5"])("rejects invalid quantity %s rather than coercing or sending it", (quantity) => {
    setup();
    line(0, "Design", "10", "1");
    fireEvent.click(screen.getByRole("button", { name: "Add line" }));
    line(1, "Another item", "1", quantity);
    submit();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText(/quantity.*positive whole number/i)).toBeVisible();
  });

  it("rejects whitespace-only customer names", () => {
    setup();
    line(0, "Design", "100");
    fireEvent.change(screen.getByRole("textbox", { name: "Customer name" }), { target: { value: "   " } });
    submit();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText(/Customer name.*required/)).toBeVisible();
  });

  it.each([["1.005", /two decimal places/], ["900000000000000", /too large/]])(
    "rejects non-representable prices instead of silently rounding %s", (price, reason) => {
      setup();
      line(0, "Service", price);
      submit();
      expect(screen.getByRole("alert")).toHaveTextContent(reason);
      expect(mutateAsync).not.toHaveBeenCalled();
    });

  it("rejects a sale one kobo below the minimum", () => {
    setup();
    line(0, "Design", "99.99");
    submit();
    expect(screen.getByText("Minimum invoice amount is ₦100.")).toBeVisible();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("sends a cent-rounded total and displays fractional naira amounts", async () => {
    setup();
    line(0, "First item", "100.10");
    fireEvent.click(screen.getByRole("button", { name: "Add line" }));
    line(1, "Second item", "0.20");
    expect(screen.getByText("₦100.3")).toBeVisible();
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0].amount).toBe(100.3);
  });

  it("provides accessible field labels and accurate optional due-date guidance", () => {
    setup();
    expect(screen.getByRole("textbox", { name: "Customer name" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Customer phone" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Customer email" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Description" })).toBeVisible();
    expect(screen.getByRole("spinbutton", { name: "Qty" })).toBeVisible();
    expect(screen.getByRole("spinbutton", { name: "Unit Price (₦)" })).toBeVisible();
    expect(screen.queryByText(/defaults to 3 days/)).not.toBeInTheDocument();
  });

  it("prefills a reviewed draft without submitting until the normal create action", async () => {
    render(<InvoiceCreateForm initialDraft={{
      customer_name: "Ada", currency: "NGN",
      lines: [{ description: "Design", quantity: 1, unit_price: 25.5 }],
    }} />);
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Ada");
    expect(screen.getByRole("spinbutton", { name: "Unit Price (₦)" })).toHaveValue(25.5);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing has been saved or sent");
    expect(mutateAsync).not.toHaveBeenCalled();
    line(0, "Reviewed design", "126.75");
    submit();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({
      customer_name: "Ada", currency: "NGN", amount: 126.75,
      lines: [{ description: "Reviewed design", quantity: 1, unit_price: 126.75 }],
    });
    expect(screen.queryByText(/Prepared from your request/)).not.toBeInTheDocument();
  });

  it("requires missing draft details instead of inventing an amount", () => {
    render(<InvoiceCreateForm initialDraft={{ customer_name: "Ada", currency: "NGN", lines: [] }} />);
    submit();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/price must be greater than 0/);
  });

  it("prefills saved customer contact details without creating or sending an invoice", () => {
    render(<InvoiceCreateForm initialDraft={{
      customer_name: "Returning buyer", customer_phone: "+2348012345678",
      customer_email: "buyer@example.test", currency: "NGN", lines: [],
    }} />);
    expect(screen.getByRole("textbox", { name: "Customer name" })).toHaveValue("Returning buyer");
    expect(screen.getByRole("textbox", { name: "Customer phone" })).toHaveValue("+2348012345678");
    expect(screen.getByRole("textbox", { name: "Customer email" })).toHaveValue("buyer@example.test");
    expect(mutateAsync).not.toHaveBeenCalled();
    submit();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
