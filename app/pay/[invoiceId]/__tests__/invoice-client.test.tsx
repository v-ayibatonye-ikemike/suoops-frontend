import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InvoiceClient } from "../invoice-client";

const invoice = { invoice_id: "INV-1", status: "paid", amount: "1000", business_name: "Test store" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe("Transfer reference", () => {
  it("shows a copyable reference with the bank details", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    vi.stubGlobal("fetch", vi.fn());
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: false, payment_reference: "SUO-010J",
      account_number: "0123456789", account_name: "Seller", bank_name: "Bank",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText("SUO-010J")).toBeVisible();
    expect(screen.getByText(/Type this in your transfer description/)).toBeVisible();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy reference" })));
    expect(writeText).toHaveBeenCalledWith("SUO-010J");
  });

  it("asks for only the balance after a part payment", () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    vi.stubGlobal("fetch", vi.fn());
    render(<InvoiceClient initialInvoice={{
      ...invoice, amount: "15000", status: "pending", currency: "NGN", online_payments_enabled: false,
      amount_paid: "5000", balance_due: "10000", account_number: "0123456789", account_name: "Seller", bank_name: "Bank",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText("Balance due")).toBeVisible();
    expect(screen.getByText(/Paid so far .*5,000.* of .*15,000/)).toBeVisible();
    expect(screen.getByText(/send exactly .*10,000/)).toBeVisible();
  });
});

describe("Paid invoice provenance", () => {
  it.each([
    ["business", "Recorded by the business"],
    ["suoops", "Confirmed by SuoOps"],
  ] as const)("labels %s confirmations", (payment_confirmation, label) => {
    window.history.replaceState({}, "", "/pay/INV-1");
    vi.stubGlobal("fetch", vi.fn());
    render(<InvoiceClient initialInvoice={{ ...invoice, paid_at: "2026-12-01T10:00:00Z", payment_confirmation }}
      invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText(label)).toBeVisible();
  });

  it("lists event tickets bought with a paid invoice", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const fetchMock = vi.fn().mockResolvedValue(json({ items: [
      { code: "ABCDEFGHJKMNPQRSTVWX", display_code: "ABCD", event_name: "Jazz Night", starts_label: "Sat 15 Jun", seq: 1 },
    ] }));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{ ...invoice, has_tickets: true }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(await screen.findByRole("link", { name: "Jazz Night · Ticket #1" })).toHaveAttribute("href", "/ticket/ABCDEFGHJKMNPQRSTVWX");
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/public/tickets/invoice/INV-1", { cache: "no-store" });
  });
});

describe("Payment return recovery", () => {
  it.each([
    ["pending", null, 200, true],
    ["pending", "BTC", 200, false],
    ["pending", null, 503, false],
    ["paid", null, 200, false],
    ["pending", undefined, 200, false],
  ] as const)("rechecks rejected checkout: %s, %s, %s", async (status, asset, code, unlocked) => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const initial = { ...invoice, status: "pending", currency: "NGN", online_payments_enabled: true,
      crypto_assets: ["BTC"], usdt_checkout_reserved: false };
    const request = vi.fn().mockResolvedValueOnce(json({}, 422))
      .mockResolvedValueOnce(json({ ...initial, status, crypto_reserved_asset: asset }, code));
    vi.stubGlobal("fetch", request);
    render(<InvoiceClient initialInvoice={initial} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    fireEvent.click(screen.getByRole("radio", { name: "Cryptocurrency" }));
    await act(async () => fireEvent.click(screen.getByText("Continue with BTC")));
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith("http://api.test/public/invoices/INV-1", { cache: "no-store" });
    expect(Boolean(screen.queryByRole("radio", { name: "Cryptocurrency" }))).toBe(unlocked);
    expect(Boolean(screen.queryByText(/No payment started/))).toBe(unlocked);
  });

  it.each([200, 503])("blocks repeat payments on an unresolved return (%s)", async status => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({ status: "pending" }, status)));
    await act(async () => render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: true,
      crypto_assets: ["BTC"], account_number: "0123456789", account_name: "Seller", bank_name: "Bank",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />));
    expect(screen.queryByRole("button", { name: /Pay .* now|sent the transfer|Continue with BTC/ })).toBeNull();
    expect(screen.queryByText("0123456789")).toBeNull();
    expect(screen.getByRole("button", { name: "Check payment again" })).toBeVisible();
  });

  it("does not request payment or show a due date after cancellation", () => {
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "cancelled", due_date: "2026-12-20" }}
      invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.queryByText(/Amount Due|^Due |pay the business directly/i)).toBeNull();
    expect(screen.getByText("Invoice Cancelled")).toBeVisible();
  });
  it.each([
    ["BTC", "bitcoin", "1BoatSLRHtKNngkdXEeobR76b53LETtpyT", "0.01234567 BTC"],
    ["USDC", "ethereum", "0x" + "b".repeat(40), "1.234567 USDC"],
    ["USDT", "ethereum", "0x" + "c".repeat(40), "1.234567 USDT"],
  ])("reserves only the selected %s and displays its exact precision", async (asset, chain, address, amount) => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const fetchMock = vi.fn().mockResolvedValueOnce(json({
      asset, chain, address, estimated_units: 1234567, amount_kobo: 102500, state: "awaiting_deposit", reference: `SUOOPS-${asset}-ref`,
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{ ...invoice, currency: "NGN", status: "pending",
      crypto_assets: ["USDT", "BTC", "USDC", "ETH", "SOL"], online_payments_enabled: true,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    fireEvent.click(screen.getByRole("radio", { name: "Cryptocurrency" }));
    expect(screen.queryByRole("radio", { name: /SOL|^ETH / })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(asset) }));
    await act(async () => fireEvent.click(screen.getByText(`Continue with ${asset}`)));
    expect(fetchMock).toHaveBeenCalledWith(`http://api.test/public/invoices/INV-1/crypto/${asset}`,
      expect.objectContaining({ method: "POST" }));
    expect(screen.getByText(`Estimated amount: ${amount}`)).toBeInTheDocument();
    expect(screen.getByText(/Checkout total: ₦1,025\.00/)).toBeVisible();
    expect(screen.getByRole("button", { name: `Copy ${asset} address` })).toBeVisible();
    expect(screen.getByText(address)).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Pay .* now/ })).toBeNull();
  });

  it("does not show an address when the returned network differs", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const address = "0x" + "a".repeat(40);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({
      asset: "USDC", chain: "bitcoin", address, estimated_units: 1234567,
      state: "awaiting_deposit", reference: "SUOOPS-USDC-ref",
    })));
    render(<InvoiceClient initialInvoice={{ ...invoice, currency: "NGN", status: "pending",
      crypto_assets: ["USDC"], crypto_reserved_asset: "USDC",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    await act(async () => fireEvent.click(screen.getByText("Continue with USDC")));
    expect(screen.getByRole("alert")).toHaveTextContent("Do not send funds");
    expect(screen.queryByText(address)).toBeNull();
  });
  it.each(["10.00", null])("keeps the international charge in NGN with USD estimate %s", estimate => {
    window.history.replaceState({}, "", "/pay/INV-1");
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "pending", currency: "NGN",
      amount: 15000, online_payments_enabled: true, international_cards_available: true,
      usd_estimate: estimate, usdt_checkout_available: true,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.queryByText(/Estimated USD|USD estimate unavailable/)).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Debit or credit card" }));
    expect(screen.getByText(estimate ? /Estimated USD \$10\.00/ : /USD estimate unavailable/))
      .toHaveTextContent(/invoice amount is .*15,000.* in NGN before processing fees/);
    expect(screen.getByText(/Paystack adds its processing fee/)).toBeVisible();
    expect(screen.queryByText("Continue with USDT")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Cryptocurrency" }));
    expect(screen.getByText("Continue with USDT")).toBeInTheDocument();
    expect(screen.queryByText(/Paystack adds its processing fee/)).toBeNull();
    expect(screen.queryByText(/Estimated USD|USD estimate unavailable/)).toBeNull();
  });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ status: "pending" })));
    window.history.replaceState({}, "", "/pay/INV-1?ref=INVPAY-RETURN");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it.each([100500000, 100500001])("only reveals matched Ethereum instructions for fixed USDT (%i)", async units => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({
      state: "awaiting_deposit", reference: "REF", chain: "ethereum", address: "deposit-address",
      estimated_usdt_units: units,
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "pending", amount: 10050, currency: "USDT",
      usdt_checkout_available: true, online_payments_enabled: true, usd_ngn_checkout_available: true,
      lines: [{ description: "Service", quantity: 2, unit_price: 5025 }],
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText("2 × 50.25 USDT")).toBeInTheDocument();
    expect(screen.queryByText(/transfer|Paystack|NGN payment quote|pay .* now/i)).toBeNull();
    await act(async () => fireEvent.click(screen.getByText("Continue with USDT")));
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(screen.queryByText(/estimate/i)).toBeNull();
    expect(Boolean(screen.queryByText("deposit-address"))).toBe(units === 100500000);
    expect(Boolean(screen.queryByText("Send exactly 100.50 USDT"))).toBe(units === 100500000);
  });

  it("reconciles protection on return even when the invoice is already paid", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ status: "paid" })).mockResolvedValueOnce(json(invoice));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => render(<InvoiceClient initialInvoice={invoice} invoiceId="INV-1" apiBaseUrl="http://api.test" />));
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/public/invoices/INV-1/verify?reference=INVPAY-RETURN", { method: "POST" },
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("offers reconciliation retry without asking a debited buyer to pay again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json({ status: "paid" }))
      .mockResolvedValueOnce(json(invoice)));
    await act(async () => render(<InvoiceClient initialInvoice={invoice} invoiceId="INV-1" apiBaseUrl="http://api.test" />));
    expect(screen.getByRole("alert")).toHaveTextContent("If you were debited, don't pay again.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Check payment again" })));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("continues polling after a temporary HTTP failure", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json(invoice));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "pending" }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    await act(async () => vi.advanceTimersByTimeAsync(8000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent("retry automatically");
    await act(async () => vi.advanceTimersByTimeAsync(12000));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Payment Confirmed")).toBeVisible();
  });

  it("shows a personal badge without a business endorsement", () => {
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "pending", merchant_tier: "identity", merchant_verified: false }}
      invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText("Verified Seller")).toBeVisible();
    expect(screen.queryByText("Verified Business")).toBeNull();
  });
  it.each([true, false, undefined])("shows business verification only for explicit approval: %s", (verified) => {
    render(<InvoiceClient initialInvoice={{ ...invoice, status: "pending", merchant_verified: verified }}
      invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(Boolean(screen.queryByText("Verified Business"))).toBe(verified === true);
    expect(screen.queryByText(/Verified on Suoops|a verified business/i)).not.toBeInTheDocument();
  });
  it("routes bank transfer through NGN checkout even with stale merchant details", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ detail: "Gateway unavailable" }, 502));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: true,
      international_cards_available: true, online_only: false, bank_name: "Test bank",
      account_number: "0123456789", account_name: "Test store",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByRole("radio", { name: "Bank transfer" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Debit or credit card" }));
    expect(screen.getByText(/your bank sets the exchange rate/)).toBeInTheDocument();
    expect(screen.getByText(/Bank settlement is not instant/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pay .* now/ })).toBeInTheDocument();
    expect(screen.queryByText("0123456789")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Bank transfer" }));
    expect(screen.queryByText("0123456789")).toBeNull();
    expect(screen.queryByRole("button", { name: /sent the transfer/ })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Pay .* now/ })));
    expect(screen.getByText("Gateway unavailable")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/public/invoices/INV-1/pay",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ bank_transfer_only: true }) }));
    expect(screen.queryByText("0123456789")).toBeNull();
  });
  it("keeps direct transfers for offline merchants", () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: false,
      online_only: false, bank_name: "Test bank", account_number: "0123456789", account_name: "Test store",
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByText("0123456789")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pay .* now/ })).toBeNull();
    expect(screen.getByRole("button", { name: /sent the transfer/ })).toBeInTheDocument();
  });

  it("shows a USD invoice with an explicit NGN charge before starting Paystack", async () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    const fetchMock = vi.fn().mockResolvedValueOnce(json({
      ngn_kobo: 15000000, rate: "1500", expires_at: Math.floor(Date.now() / 1000) + 60,
      rate_source: "CBN NFEM weighted average", rate_date: "2026-12-14",
      quote_token: "quoted-amount", resume: false,
    })).mockResolvedValueOnce(json({ detail: "Refresh quote" }, 409));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "USD", amount: "100", online_only: true,
      usd_ngn_checkout_available: true,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Get an NGN payment quote" })));
    expect(screen.getByText("Invoice total: $100.00 USD")).toBeVisible();
    expect(screen.getByText(/Source: CBN NFEM weighted average.*Rate date: 2026-12-14/)).toBeVisible();
    expect(screen.getByText(/Quote expires at/)).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Paystack adds its processing fee/)).toBeVisible();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Pay .*150,000.* via Paystack/ })));
    expect(fetchMock).toHaveBeenLastCalledWith(
      "http://api.test/public/invoices/INV-1/pay",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ quote_token: "quoted-amount" }) }),
    );
  });

  it("does not advertise cards or offline transfer for protected online-only orders", () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: true,
      international_cards_available: false, online_only: true,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.queryByText(/local or foreign card/)).not.toBeInTheDocument();
    expect(screen.queryByText(/or pay by transfer/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sent the transfer/ })).not.toBeInTheDocument();
  });

  it.each([
    [false, true, false], [true, false, true], [undefined, false, false], [undefined, true, true],
  ] as const)("gates cards on %s with legacy international flag %s", (cards, international, visible) => {
    window.history.replaceState({}, "", "/pay/INV-1");
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", online_payments_enabled: true,
      cards_available: cards, international_cards_available: international,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    expect(screen.getByRole("radio", { name: "Bank transfer" })).toBeChecked();
    expect(Boolean(screen.queryByRole("radio", { name: "Debit or credit card" }))).toBe(visible);
  });

  it("shows the public number, expandable items and paid receipt", () => {
    window.history.replaceState({}, "", "/pay/DEMO-private-reference");
    const id = "DEMO-private-reference";
    render(<InvoiceClient initialInvoice={{
      ...invoice, invoice_id: id, display_number: "DEMO-42", receipt_pdf_url: "/receipt.pdf",
      lines: [{ description: "Canvas", quantity: 2, unit_price: 500 }],
    }} invoiceId={id} apiBaseUrl="http://api.test" />);
    expect(screen.getByText("Invoice DEMO-42")).toBeVisible();
    expect(screen.queryByText(new RegExp(id))).toBeNull();
    expect(screen.getByText("Canvas")).not.toBeVisible();
    fireEvent.click(screen.getByText(/Invoice details/));
    expect(screen.getByText("Canvas")).toBeVisible();
    expect(screen.getByRole("link", { name: "Download Receipt" })).toHaveAttribute("href", "/receipt.pdf");
  });

  it("explains approved foreign cards on protected orders without enabling offline transfer", () => {
    window.history.replaceState({}, "", "/pay/INV-1");
    render(<InvoiceClient initialInvoice={{
      ...invoice, status: "pending", currency: "NGN", online_payments_enabled: true,
      international_cards_available: true, online_only: true,
    }} invoiceId="INV-1" apiBaseUrl="http://api.test" />);
    fireEvent.click(screen.getByRole("radio", { name: "Debit or credit card" }));
    expect(screen.getByText(/your bank sets the exchange rate/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sent the transfer/ })).not.toBeInTheDocument();
  });
});
