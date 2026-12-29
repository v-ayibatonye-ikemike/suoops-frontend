"use client";
import { FeaturePreview } from "@/components/feature-preview";
import { PoweredByLink } from "@/components/powered-by-link";

import { useCallback, useEffect, useRef, useState } from "react";

import { ArrowRight, Check, ChevronDown, CircleCheck, CircleOff, Coins, Copy, CreditCard, Download, Landmark, LockKeyhole } from "lucide-react";
import type { components } from "@/api/types";
import { MerchantBadge } from "@/components/merchant-badge";
import { formatPaidAt } from "../../../src/utils/formatDate";
import { printPdf } from "../../../src/utils/printPdf";
import { UsdtCheckout } from "./usdt-checkout";
import { CryptoCheckout } from "./crypto-checkout";
import { InvoiceTickets } from "./invoice-tickets";
import { formatUsdt, usdtDecimal } from "@/lib/invoice-usdt";

const CONFIRMATION = {
  suoops: "Confirmed by SuoOps",
  business: "Recorded by the business",
  under_review: "Recorded by the business · under review",
} as const;

type InvoicePublic = components["schemas"]["InvoicePublicOut"] & {
  payment_confirmation?: "suoops" | "business" | "under_review" | null;
  tracking_url?: string | null;
  has_tickets?: boolean;
  payment_reference?: string | null;
  amount_paid?: string | null;
  balance_due?: string | null;
  cards_available?: boolean;
  display_number?: string | null;
  pdf_url?: string | null;
  receipt_pdf_url?: string | null;
  online_payments_enabled?: boolean;
  usd_ngn_checkout_available?: boolean;
  usd_estimate?: string | null;
  usdt_checkout_available?: boolean;
  crypto_assets?: string[];
  crypto_reserved_asset?: string | null;
  usdt_checkout_reserved?: boolean;
  online_only?: boolean;
};

type Props = {
  returning?: boolean;
  initialInvoice: InvoicePublic;
  invoiceId: string;
  apiBaseUrl: string;
};

const formatCurrency = (value: string | number | null | undefined, currency = "NGN") => {
  if (currency === "USDT" && value != null) return formatUsdt(Number(value));
  if (value == null || value === "") return "—";
  const amount = Number(value);
  if (Number.isNaN(amount)) return value;
  const cur = currency === "USD" ? "USD" : "NGN";
  const locale = cur === "USD" ? "en-US" : "en-NG";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: cur,
    minimumFractionDigits: cur === "USD" ? 2 : 0,
  }).format(amount);
};

function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

type Method = "card" | "online-transfer" | "transfer" | "crypto";

export function InvoiceClient({ initialInvoice, invoiceId, apiBaseUrl, returning = false }: Props) {
  const [selected, setSelected] = useState<Method>();
  const [checking, setChecking] = useState(returning);
  const inFlight = useRef(false);
  const [invoice, setInvoice] = useState<InvoicePublic>(initialInvoice);
  const [localCoin, setLocalCoin] = useState<string>();
  const reservedCoin = invoice.crypto_reserved_asset || localCoin;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshAttempt, setRefreshAttempt] = useState(0);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [verificationError, setVerificationError] = useState(false);
  const [verificationAttempt, setVerificationAttempt] = useState(0);
  // Buyer-only escrow RELEASE code for held storefront orders. It's stashed in
  // this tab's sessionStorage at checkout (keyed by invoice) and revealed here
  // AFTER payment. sessionStorage is deliberate: it survives the payment redirect
  // but is wiped when the tab closes, so the code never persists on a shared
  // device. It never reaches the seller or the rider, and the WhatsApp message
  // is the durable copy.
  const [releaseCode, setReleaseCode] = useState<string | null>(null);
  const [copyError, setCopyError] = useState(false);

  useEffect(() => {
    try {
      const code = window.sessionStorage.getItem(`suoops_release:${invoiceId}`);
      if (code) setReleaseCode(code);
    } catch {
      /* storage blocked — the code is also on the buyer's WhatsApp */
    }
  }, [invoiceId]);

  const [ngnQuote, setNgnQuote] = useState<{
    ngn_kobo: number; rate: string; expires_at: number; quote_token?: string; resume: boolean;
    rate_source?: string; rate_date?: string;
  } | null>(null);
  const isPaid = invoice.status === "paid";
  const isAwaiting = invoice.status === "awaiting_confirmation";
  const isClosed = invoice.status === "cancelled";
  const cur = invoice.currency ?? "NGN";
  const fixed = cur === "USDT";
  const pending = invoice.status === "pending";
  const canPay = pending && !checking && !verificationError && !refreshFailed && Number.isFinite(Number(invoice.amount))
    && Number(invoice.amount) > 0;
  const methods: { id: Method; label: string; hint: string }[] = [];
  if (canPay && cur === "NGN" && !reservedCoin && !invoice.usdt_checkout_reserved) {
    if (invoice.online_payments_enabled) {
      methods.push({ id: "online-transfer", label: "Bank transfer", hint: "Get transfer details on Paystack" });
      if (invoice.cards_available ?? invoice.international_cards_available) {
        methods.push({ id: "card", label: "Debit or credit card",
          hint: invoice.international_cards_available ? "Local or international · charged in NGN" : "Pay in naira" });
      }
    } else if (!invoice.online_only && invoice.bank_name && invoice.account_name && invoice.account_number) {
      methods.push({ id: "transfer", label: "Bank transfer", hint: "Send naira directly to the business" });
    }
  }
  if (canPay && (cur === "NGN" || fixed) && (reservedCoin || invoice.crypto_assets?.length
    || invoice.usdt_checkout_available || invoice.usdt_checkout_reserved)) {
    methods.push({ id: "crypto", label: "Cryptocurrency", hint: reservedCoin
      ? `Reserved for ${reservedCoin}` : invoice.crypto_assets?.join(" · ") || "USDT on Ethereum" });
  }
  const method = methods.find(option => option.id === selected)?.id ?? methods[0]?.id;
  const showQuote = canPay && cur === "USD" && invoice.usd_ngn_checkout_available;

  // Security: if the checkout was cancelled/closed, wipe the stashed release
  // code. An unpaid order's code is meaningless and must never linger on the
  // device (a cancelled Paystack checkout redirects back to this page).
  useEffect(() => {
    if (isClosed) {
      try {
        window.sessionStorage.removeItem(`suoops_release:${invoiceId}`);
      } catch {
        /* ignore */
      }
      setReleaseCode(null);
    }
  }, [isClosed, invoiceId]);

  const handleConfirmTransfer = useCallback(async () => {
    if (inFlight.current || method !== "transfer") return;
    inFlight.current = true;

    setIsSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(
        `${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/confirm-transfer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        },
      );

      if (!response.ok) {
        // 409s carry guest-facing reasons (e.g. stay dates taken or booking cancelled).
        const failure = response.status === 409 ? await response.json().catch(() => null) : null;
        throw new Error(typeof failure?.detail === "string" ? failure.detail : "Unable to update invoice. Please try again.");
      }

      const data = (await response.json()) as InvoicePublic;
      setInvoice(current => current.status === "pending" ? data : current);
      setFeedback(
        "Business notified! You’ll receive your receipt once they confirm.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  }, [apiBaseUrl, invoiceId, method]);

  const loadNgnQuote = useCallback(async () => {
    if (inFlight.current || !showQuote) return;
    inFlight.current = true;
    setPayLoading(true);
    setError(null);
    setNgnQuote(null);
    try {
      const response = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/ngn-quote`, { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to get an NGN quote. Please try again later.");
      setNgnQuote(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to get a quote.");
    } finally {
      inFlight.current = false;
      setPayLoading(false);
    }
  }, [apiBaseUrl, invoiceId, showQuote]);

  const handlePayNow = useCallback(async () => {
    if (inFlight.current || (method !== "card" && method !== "online-transfer" && !showQuote)) return;
    if (cur === "USD" && !ngnQuote) return;
    if (ngnQuote && !ngnQuote.resume && Date.now() >= ngnQuote.expires_at * 1000) {
      setNgnQuote(null);
      setError("This quote expired. Get a new quote before paying.");
      return;
    }
    inFlight.current = true;
    setPayLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          ...(method === "online-transfer" ? { body: JSON.stringify({ bank_transfer_only: true }) }
            : ngnQuote ? { body: JSON.stringify({ quote_token: ngnQuote.quote_token }) } : {}),
        },
      );
      if (!response.ok) {
        if (ngnQuote) setNgnQuote(null);
        const failure = await response.json().catch(() => null);
        throw new Error(typeof failure?.detail === "string" ? failure.detail : "Unable to start payment. Please try again.");
      }
      const data = (await response.json()) as { authorization_url?: string };
      if (data.authorization_url) {
        const destination = new URL(data.authorization_url);
        if (destination.protocol !== "https:" || destination.username || destination.password) {
          throw new Error("Cannot open this payment link. Please contact support.");
        }
        window.location.href = destination.href;
        return;
      }
      throw new Error("Payment could not be started.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      inFlight.current = false;
      setPayLoading(false);
    }
  }, [apiBaseUrl, cur, invoiceId, method, ngnQuote, showQuote]);

  // A paid invoice may still need escrow activation after a partial webhook.
  // The backend verifies on the original collecting provider.
  useEffect(() => {
    if (isClosed || fixed || invoice.crypto_reserved_asset) {
      setChecking(false);
      return;
    }
    let reference: string | null = null;
    try {
      reference = new URLSearchParams(window.location.search).get("ref");
    } catch {
      reference = null;
    }
    if (!reference) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    setChecking(true);
    setVerificationError(false);
    (async () => {
      try {
        const res = await fetch(
          `${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/verify?reference=${encodeURIComponent(reference)}`,
          { method: "POST" },
        );
        if (cancelled) return;
        if (!res.ok) throw new Error("Payment verification unavailable");
        const data = (await res.json()) as { status?: string };
        if (data.status === "paid") {
          const fresh = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}`, { cache: "no-store" });
          if (!fresh.ok) throw new Error("Could not refresh payment receipt");
          const updated = (await fresh.json()) as InvoicePublic;
          if (updated.status !== "paid" || updated.invoice_id !== invoiceId) throw new Error("Receipt not ready");
          if (!cancelled) setInvoice(updated);
        } else if (!cancelled) {
          setVerificationError(true);
        }
      } catch (err) {
        console.warn("[verify] failed:", err);
        if (!cancelled) setVerificationError(true);
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, invoiceId, isClosed, fixed, invoice.crypto_reserved_asset, verificationAttempt]);

  // Poll for status updates with exponential backoff
  useEffect(() => {
    if (isPaid || isClosed) return;
    let delay = 8_000;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(
          `${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error("Could not refresh invoice status");
        const data = (await res.json()) as InvoicePublic;
        if (cancelled) return;
        if (data.invoice_id !== invoiceId) throw new Error("Invoice refresh mismatch");
        setRefreshFailed(false);
        setInvoice(current => current.status === "paid" || current.status === "cancelled"
          || (current.status === "awaiting_confirmation" && data.status === "pending") ? current : data);
        if (data.status === "paid" || data.status === "cancelled") {
          setVerificationError(false);
          return;
        }
      } catch (err) {
        if (!cancelled) {
          setRefreshFailed(true);
          console.warn("[poll] status fetch failed:", err);
        }
      }
      delay = Math.min(delay * 1.5, 30_000);
      if (!cancelled) timer = setTimeout(poll, delay);
    };

    timer = setTimeout(poll, refreshAttempt ? 0 : delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [apiBaseUrl, invoiceId, isPaid, isClosed, refreshAttempt]);

  const copyField = useCallback(
    async (field: string, value: string | null | undefined) => {
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        setCopyError(false);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
      } catch {
        setCopiedField(null);
        setCopyError(true);
      }
    },
    [],
  );

  const amount = formatCurrency(invoice.amount, cur);
  // After a part payment the buyer pays only the balance, by transfer.
  const partPaid = !isPaid && Boolean(invoice.balance_due) && Number(invoice.amount_paid ?? 0) > 0;
  const due = partPaid ? formatCurrency(invoice.balance_due!, cur) : amount;
  const number = invoice.display_number?.trim() || (invoiceId.length <= 12 ? invoiceId : null);
  const business = invoice.business_name || "Business";
  const items = invoice.lines ?? [];
  const processing = checking || verificationError || refreshFailed || isAwaiting;
  const online = method === "online-transfer" || method === "card";
  const documentUrl = invoice.receipt_pdf_url || invoice.pdf_url;
  const action = "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-4 text-base font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60";

  return (
    <main className="min-h-dvh bg-white text-sm text-slate-900 [overflow-wrap:anywhere] md:bg-slate-50 md:px-6 md:py-[10vh]">
      <div className="mx-auto max-w-lg md:max-w-5xl">
        <div className="grid grid-cols-1 bg-white md:grid-cols-2 md:rounded-3xl md:border md:border-slate-200 md:shadow-sm">
          <section className="min-w-0 px-5 pt-6 md:border-r md:border-slate-200 md:p-8 lg:p-12">
            <header className="flex items-center gap-3">
              {invoice.business_logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="size-12 shrink-0 rounded-xl object-contain" src={invoice.business_logo_url} alt="" />
              ) : (
                <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-900 text-xl font-bold text-white">
                  {business[0].toUpperCase()}
                </span>
              )}
              <div className="space-y-1">
                <h1 className="text-xl font-semibold tracking-tight">{business}</h1>
                <MerchantBadge tier={invoice.merchant_tier} legacyBusiness={invoice.merchant_verified} />
              </div>
            </header>
            <div className="my-5 md:my-10">
              <p className="text-slate-600">{isPaid ? "Amount paid" : partPaid ? "Balance due" : canPay ? "Amount due" : "Invoice total"}</p>
              <div className="my-1 flex items-center gap-2">
                <strong className="text-4xl tracking-tight tabular-nums lg:text-5xl">{due}</strong>
                {canPay && !reservedCoin && (
                  <button aria-label="Copy amount" className="shrink-0 cursor-pointer p-3 text-emerald-700"
                    onClick={() => copyField("amount", fixed ? usdtDecimal(Number(invoice.amount)) : String(partPaid ? invoice.balance_due : invoice.amount))}>
                    {copiedField === "amount" ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                )}
              </div>
              {partPaid && <p className="text-sm text-slate-600">Paid so far {formatCurrency(invoice.amount_paid!, cur)} of {amount}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                {number && <span>Invoice {number}</span>}
                {pending && invoice.due_date && <span>Due {formatDate(invoice.due_date)}</span>}
                {isPaid && invoice.paid_at && <span>Paid {formatPaidAt(invoice.paid_at)}</span>}
                {isPaid && invoice.payment_confirmation && <span>{CONFIRMATION[invoice.payment_confirmation]}</span>}
                {invoice.tracking_url && <a className="font-semibold underline" href={invoice.tracking_url}>Track your order</a>}
              </div>
            </div>
            <details className="group border-y border-slate-200">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-semibold text-emerald-800">
                Invoice details {items.length > 0 && `(${items.length})`}
                <ChevronDown size={18} className="group-open:rotate-180" />
              </summary>
              <div className="space-y-3 pb-4">
                {invoice.customer_name && <p>For {invoice.customer_name}</p>}
                {invoice.created_at && <p>Issued {formatDate(invoice.created_at)}</p>}
                {items.map((line, index) => (
                  <div key={index} className="flex justify-between gap-3">
                    <div>{line.description}<p className="text-xs text-slate-600">{line.quantity} × {formatCurrency(line.unit_price, cur)}</p></div>
                    <span>{formatCurrency(line.quantity * Number(line.unit_price), cur)}</span>
                  </div>
                ))}
                <p className="flex justify-between border-t border-slate-200 pt-3 font-semibold">Total <span>{amount}</span></p>
              </div>
            </details>
          </section>
          <section className="min-w-0 space-y-4 px-5 pt-6 md:p-8 lg:p-12">
            {isPaid ? (
              <div className="space-y-4">
                <CircleCheck size={40} className="text-emerald-700" />
                <h2 role="status" className="text-2xl font-semibold">Payment Confirmed</h2>
                <p>Thank you for paying {business}.</p>
                {invoice.has_tickets && <InvoiceTickets apiBaseUrl={apiBaseUrl} invoiceId={invoiceId} />}
                {invoice.receipt_pdf_url && (
                  <a href={invoice.receipt_pdf_url} download target="_blank" rel="noopener noreferrer" className={action}>
                    <Download size={18} /> Download Receipt
                  </a>
                )}
                <div className="flex flex-wrap gap-4 font-semibold text-emerald-800">
                  {invoice.pdf_url && <a href={invoice.pdf_url} target="_blank" rel="noopener noreferrer">View Invoice</a>}
                  {documentUrl && <button onClick={() => printPdf(documentUrl)}>Print {invoice.receipt_pdf_url ? "Receipt" : "Invoice"}</button>}
                </div>
              </div>
            ) : isClosed ? (
              <div className="space-y-4">
                <CircleOff size={36} className="text-slate-500" />
                <h2 className="text-xl font-semibold">Invoice Cancelled</h2>
                <p>Do not pay using a saved link or address. If you already paid, contact support. Otherwise, ask {business} for a new invoice.</p>
              </div>
            ) : processing ? (
              <div role="status" className="space-y-3">
                <h2 className="text-xl font-semibold">{isAwaiting ? "Awaiting confirmation" : "Checking payment"}</h2>
                <p>{isAwaiting ? feedback || business + " has been notified." : "Please don’t pay again."} This page updates automatically.</p>
                {(isAwaiting || refreshFailed) && !verificationError && !checking && (
                  <button className="font-semibold text-emerald-800 underline" onClick={() => setRefreshAttempt(n => n + 1)}>Check payment again</button>
                )}
              </div>
            ) : !method && !showQuote ? (
              <p role="alert">Payment is unavailable. Contact the business before sending any money.</p>
            ) : null}
            {releaseCode && isPaid && (
              <div className="border-b border-slate-100 bg-brand-jade/5 px-6 py-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-jadeText">
                    Your release code
                  </h3>
                  <button
                    onClick={() => copyField("release", releaseCode)}
                    className="rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-jade ring-1 ring-brand-jade/20 transition hover:bg-brand-jade/10"
                    aria-label="Copy release code"
                  >
                    {copiedField === "release" ? "✓ Copied" : "Copy"}
                  </button>
                </div>
                <div className="my-3 rounded-xl bg-white py-4 text-center text-3xl font-bold tracking-[0.4em] text-brand-jade ring-1 ring-brand-jade/10">
                  {releaseCode}
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Share this code with the <span className="font-semibold">seller</span>{" "}
                  <span className="font-semibold">only after you&apos;ve received what you paid for</span> — it
                  releases your payment. Don&apos;t share it before then, or with anyone else. We&apos;ve
                  also sent it to your WhatsApp.
                </p>
              </div>
            )}
            {copyError && <p role="alert" className="mx-6 mt-4 text-sm text-amber-900">Copy failed. Select the text and copy it manually.</p>}
            {refreshFailed && !isPaid && !isClosed && !verificationError && (
              <p role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                We couldn’t refresh your payment status. Don’t send money while we reconnect. We’ll retry automatically.
              </p>
            )}
            {verificationError && !isClosed && (
              <div role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p>We couldn&apos;t finish checking this payment. If you were debited, don&apos;t pay again.</p>
                <button
                  type="button"
                  onClick={() => setVerificationAttempt((attempt) => attempt + 1)}
                  className="mt-2 font-semibold underline"
                >
                  Check payment again
                </button>
                {" · "}
                <a href="https://support.suoops.com" className="font-semibold underline">Contact support</a>
              </div>
            )}
            {error && pending && (
              <div
                className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
                role="alert"
              >
                {error}
              </div>
            )}
            {methods.length > 0 && !reservedCoin && !invoice.usdt_checkout_reserved && (
              <fieldset className="space-y-2" disabled={payLoading || isSubmitting}>
                <legend className="mb-4 text-lg font-semibold">Payment method</legend>
                {methods.map(({ id, label, hint }) => {
                  const Icon = id === "crypto" ? Coins : id === "card" ? CreditCard : Landmark;
                  return (
                    <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-emerald-700 ${
                      method === id ? "border-emerald-600 bg-emerald-50" : "border-slate-200 hover:border-emerald-400"
                    }`}>
                      <Icon size={20} className="shrink-0 text-emerald-800" />
                      <span className="grow font-semibold">{label}<span className="block text-xs font-normal text-slate-600">{hint}</span></span>
                      <input type="radio" name="method" aria-label={label} checked={method === id} className="size-4 shrink-0 accent-emerald-700"
                        onChange={() => { setSelected(id); setError(null); setCopyError(false); }} />
                    </label>
                  );
                })}
              </fieldset>
            )}
            {method === "transfer" && (
              <div className="space-y-2">
                {([ ["Bank", invoice.bank_name], ["Account number", invoice.account_number], ["Account name", invoice.account_name] ] as const).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <div><p className="text-xs text-slate-600">{label}</p><strong>{value}</strong></div>
                    <button aria-label={"Copy " + label.toLowerCase()} onClick={() => copyField(label, value)} className="p-2 font-semibold text-emerald-800">
                      {copiedField === label ? "Copied" : "Copy"}
                    </button>
                  </div>
                ))}
                {invoice.payment_reference && (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 p-3">
                    <div>
                      <p className="text-xs text-slate-600">Transfer description / reference</p>
                      <strong className="font-mono">{invoice.payment_reference}</strong>
                      <p className="mt-1 text-xs text-slate-600">Type this in your transfer description so the business can match your payment.</p>
                    </div>
                    <button aria-label="Copy reference" onClick={() => copyField("Reference", invoice.payment_reference!)} className="p-2 font-semibold text-emerald-800">
                      {copiedField === "Reference" ? "Copied" : "Copy"}
                    </button>
                  </div>
                )}
                <p>Check the account name and send exactly {due}. Notify the business below only after sending.</p>
              </div>
            )}
            {method === "card" && invoice.international_cards_available && (
              <div className="space-y-2 text-xs text-slate-600">
                <p>{invoice.usd_estimate ? "Estimated USD $" + invoice.usd_estimate + " at the CBN rate. " : "USD estimate unavailable. "}
                  The invoice amount is {amount} in NGN before processing fees. For foreign cards, your bank sets the exchange rate and may add fees.</p>
                <p>The business receives naira after fees. Bank settlement is not instant.</p>
              </div>
            )}
            {showQuote && ngnQuote && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <p>Invoice total: {formatCurrency(invoice.amount, "USD")} USD</p>
                <p>Reference rate: ₦{ngnQuote.rate} per $1 USD</p>
                {ngnQuote.rate_source && ngnQuote.rate_date && (
                  <p>Source: {ngnQuote.rate_source} · Rate date: {ngnQuote.rate_date}</p>
                )}
                <p>{ngnQuote.resume
                  ? "Continuing your existing Paystack checkout at the locked exchange rate."
                  : `Quote expires at ${new Date(ngnQuote.expires_at * 1000).toLocaleTimeString()}.`}</p>
                <p>Paystack charges NGN. Your card issuer may apply its own conversion rate and fees.</p>
              </div>
            )}
            {canPay && (online || showQuote || method === "crypto") && <FeaturePreview feature="Online payments" />}
            {method === "crypto" && cur === "NGN" && (invoice.crypto_assets?.length || reservedCoin) ? (
              <CryptoCheckout key={invoiceId}
                assets={invoice.crypto_assets ?? []} reserved={reservedCoin} disabled={payLoading}
                apiBaseUrl={apiBaseUrl} invoiceId={invoiceId} onReserve={setLocalCoin} />
            ) : method === "crypto" && (invoice.usdt_checkout_available || invoice.usdt_checkout_reserved) && (
              <UsdtCheckout apiBaseUrl={apiBaseUrl} invoiceId={invoiceId}
                fixedCents={fixed ? Number(invoice.amount) : undefined} />
            )}
            {(online || showQuote) && (
              <p className="text-xs text-slate-600">Paystack adds its processing fee. Review the final total before confirming.</p>
            )}
            {(online || showQuote || method === "transfer") && (
              <div className="sticky bottom-0 z-10 bg-white py-3 pb-[max(12px,env(safe-area-inset-bottom))] md:static md:py-0">
                <button className={action} disabled={payLoading || isSubmitting}
                  onClick={method === "transfer" ? handleConfirmTransfer : showQuote && !ngnQuote ? loadNgnQuote : handlePayNow}>
                  {payLoading || isSubmitting ? "Please wait…" : method === "transfer" ? "I’ve sent the transfer" : online ? `Pay ${amount} + fee now` : ngnQuote
                    ? `${ngnQuote.resume ? "Continue paying" : "Pay"} ${formatCurrency((ngnQuote.ngn_kobo / 100).toFixed(2))} + fee via Paystack`
                    : "Get an NGN payment quote"}
                  <ArrowRight size={18} className="shrink-0" />
                </button>
              </div>
            )}
          </section>
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 p-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1"><LockKeyhole size={13} /> Secure checkout by <strong className="text-emerald-800">SuoOps</strong></span>
          <a href="https://support.suoops.com" className="underline">Contact support</a>
          <PoweredByLink surface="pay" className="basis-full" />
        </footer>
      </div>
    </main>
  );
}
