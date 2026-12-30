"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { Drawer } from "@/components/ui/drawer";
import { storefrontFee } from "@/constants/pricing";
import { getConfig } from "@/lib/config";

import { errorDetail, getPublicStayCalendar, getStayQuote } from "./api";
import { DateRangeCalendar } from "./date-range-calendar";
import { estimateStay, formatNaira, formatStayDate, lagosToday, stayRuleError } from "./dates";
import type { PublicStayCalendar, PublicStayInfo, StayQuote } from "./types";

export interface StayProduct {
  id: number;
  name: string;
  description?: string | null;
  stay: PublicStayInfo;
}

interface Props {
  slug: string;
  product: StayProduct | null;
  onlinePaymentsEnabled: boolean;
  onClose: () => void;
}

const TAKEN = "Those dates are not available. Choose other dates.";

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}
          className="grid h-11 w-11 place-items-center rounded-lg border disabled:opacity-30">
          <Minus aria-hidden className="h-4 w-4" />
        </button>
        <span aria-live="polite" className="w-8 text-center font-semibold">{value}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}
          className="grid h-11 w-11 place-items-center rounded-lg border disabled:opacity-30">
          <Plus aria-hidden className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Guest booking drawer for a stay: dates, guests, live quote, then request or pay. */
export function StayBooking({ slug, product, onlinePaymentsEnabled, onClose }: Props) {
  return (
    <Drawer open={!!product} onClose={onClose} title={product ? `Book ${product.name}` : "Book your stay"} size="max-w-md">
      {product && <StayBookingForm key={product.id} slug={slug} product={product} onlinePaymentsEnabled={onlinePaymentsEnabled} />}
    </Drawer>
  );
}

function StayBookingForm({ slug, product, onlinePaymentsEnabled }: Omit<Props, "product" | "onClose"> & { product: StayProduct }) {
  const { apiBaseUrl } = getConfig();
  const today = useMemo(() => lagosToday(), []);
  const [calendar, setCalendar] = useState<PublicStayCalendar | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarVersion, setCalendarVersion] = useState(0);
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [guests, setGuests] = useState(1);
  const [units, setUnits] = useState(1);
  const [quote, setQuote] = useState<StayQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteVersion, setQuoteVersion] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const info: PublicStayInfo = calendar ?? product.stay;
  const unavailable = useMemo(() => new Set(calendar?.unavailable_dates ?? []), [calendar]);
  const maxUnits = Math.max(1, Math.min(info.units_available, 50));
  const maxGuests = Math.min(100, info.max_guests ? info.max_guests * units : 100);

  useEffect(() => {
    let active = true;
    setCalendarError(null);
    getPublicStayCalendar(apiBaseUrl, slug, product.id)
      .then((data) => { if (active) setCalendar(data); })
      .catch((err: unknown) => { if (active) setCalendarError(err instanceof Error ? err.message : "Could not load the free dates."); });
    return () => { active = false; };
  }, [apiBaseUrl, slug, product.id, calendarVersion]);

  const estimate = checkIn && checkOut ? estimateStay(info, checkIn, checkOut, units) : null;
  const ruleError = estimate ? stayRuleError(product.name, info, estimate.nights, guests, units) : null;

  useEffect(() => {
    setQuote(null);
    setQuoteError(null);
    if (!checkIn || !checkOut || ruleError) return;
    let active = true;
    setQuoting(true);
    const timer = setTimeout(() => {
      getStayQuote(apiBaseUrl, slug, product.id, { check_in: checkIn, check_out: checkOut, guests, units })
        .then((data) => {
          if (!active) return;
          setQuote(data);
          if (!data.available) setCalendarVersion((v) => v + 1);
        })
        .catch((err: unknown) => { if (active) setQuoteError(err instanceof Error ? err.message : "Could not get the price."); })
        .finally(() => { if (active) setQuoting(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); setQuoting(false); };
  }, [apiBaseUrl, slug, product.id, checkIn, checkOut, guests, units, ruleError, quoteVersion]);

  const setUnitsClamped = (n: number) => {
    setUnits(n);
    if (info.max_guests && guests > info.max_guests * n) setGuests(info.max_guests * n);
  };

  const quoteTotal = quote ? quote.total_kobo / 100 : 0;
  const serviceFee = onlinePaymentsEnabled && quote ? storefrontFee(quoteTotal) : 0;
  const payKobo = quote ? quote.total_kobo + Math.round(serviceFee * 100) : 0;

  const trimmedPhone = phone.trim();
  const trimmedEmail = email.trim();
  const contactHint = !name.trim() ? "Enter your name."
    : onlinePaymentsEnabled && trimmedPhone.length < 6 ? "Enter your phone number."
    : !onlinePaymentsEnabled && !trimmedPhone && !trimmedEmail ? "Enter a phone number or email so the host can reach you."
    : trimmedPhone && !/^\+?\d{6,15}$/.test(trimmedPhone.replace(/[\s()-]/g, "")) ? "Check your phone number."
    : trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ? "Check your email address."
    : null;
  const hint = !checkIn ? "Choose your check-in date."
    : !checkOut ? "Choose your check-out date."
    : ruleError ?? quoteError
    ?? (quoting || !quote ? "Getting your price…" : !quote.available ? TAKEN : contactHint);
  const canSubmit = !hint && !submitting && Boolean(quote?.available);

  const onDatesChange = useCallback(({ checkIn: a, checkOut: b }: { checkIn: string | null; checkOut: string | null }) => {
    setCheckIn(a);
    setCheckOut(b);
    setError(null);
  }, []);

  const submit = async () => {
    if (!canSubmit || !quote || !checkIn || !checkOut || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const action = onlinePaymentsEnabled ? "order" : "requests";
      const res = await fetch(`${apiBaseUrl}/public/store/${slug}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customer_name: name.trim(),
          customer_phone: trimmedPhone || null,
          ...(!onlinePaymentsEnabled && { customer_email: trimmedEmail || null }),
          items: [{ product_id: product.id, quantity: units }],
          check_in: checkIn,
          check_out: checkOut,
          guests,
          expected_total_kobo: onlinePaymentsEnabled ? payKobo : quote.total_kobo,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        detail?: unknown; received?: boolean; authorization_url?: string; tracking_url?: string | null;
      };
      if (!res.ok) {
        const detail = errorDetail(data);
        if (res.status === 409 && detail?.startsWith("Those dates")) {
          setCheckOut(null);
          setCheckIn(null);
          setCalendarVersion((v) => v + 1);
        } else if (res.status === 409) {
          setQuoteVersion((v) => v + 1);
        }
        throw new Error(detail || "Could not send your booking. Please try again.");
      }
      if (onlinePaymentsEnabled) {
        if (!data.authorization_url) throw new Error("Could not start payment. Please try again.");
        window.location.href = data.authorization_url;
        return;
      }
      if (data.received !== true) throw new Error("Could not confirm your booking request.");
      setTrackingUrl(data.tracking_url ?? null);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-lg font-semibold">Booking request sent</p>
        <p>Your dates are held for 2 hours. The host will send you an invoice to pay and secure them.</p>
        {checkIn && checkOut && <p className="text-sm text-slate-600">{formatStayDate(checkIn)} → {formatStayDate(checkOut)} · {guests} guest{guests === 1 ? "" : "s"}</p>}
        {trackingUrl && (
          <a href={trackingUrl} className="flex min-h-12 items-center justify-center rounded-xl bg-brand-evergreen px-4 font-semibold text-white">
            Track your booking
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 break-words">
      <div className="text-sm text-slate-700">
        <p className="text-lg font-bold text-slate-900">
          {formatNaira(info.nightly_price)} <span className="text-sm font-normal">/ night</span>
        </p>
        {info.weekend_price && <p>Friday and Saturday nights: {formatNaira(info.weekend_price)}</p>}
        <p>
          Check-in from {info.check_in_time} · Check-out by {info.check_out_time}
          {info.min_nights > 1 && ` · Minimum ${info.min_nights} nights`}
          {info.max_guests && ` · Sleeps ${info.max_guests}`}
        </p>
      </div>

      {calendarError ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {calendarError}{" "}
          <button type="button" onClick={() => setCalendarVersion((v) => v + 1)} className="min-h-11 font-semibold underline">Retry</button>
        </p>
      ) : !calendar ? (
        <p role="status" className="text-sm text-slate-600">Loading free dates…</p>
      ) : (
        <DateRangeCalendar today={today} unavailable={unavailable} checkIn={checkIn} checkOut={checkOut} onChange={onDatesChange} />
      )}

      <div className="space-y-2">
        <Stepper label="Guests" value={guests} min={1} max={maxGuests} onChange={setGuests} />
        {maxUnits > 1 && <Stepper label="Rooms" value={units} min={1} max={maxUnits} onChange={setUnitsClamped} />}
      </div>

      {estimate && !ruleError && (
        <section aria-label="Price" aria-busy={quoting} className="rounded-xl bg-slate-50 p-3 text-sm">
          {quote && quote.available ? (
            <dl className="space-y-1">
              <div className="flex justify-between gap-2">
                <dt>{quote.nights} night{quote.nights === 1 ? "" : "s"}{quote.units > 1 && ` × ${quote.units} rooms`}{quote.weekend_nights > 0 && ` (${quote.weekend_nights} weekend)`}</dt>
                <dd>{formatNaira(quote.long_stay_discount ? quote.nights_subtotal : quote.nights_total)}</dd>
              </div>
              {specialNights(quote).map((label) => (
                <p key={label} className="text-xs text-brand-textMuted">Includes {label} pricing</p>
              ))}
              {quote.long_stay_discount && (
                <div className="flex justify-between gap-2 text-emerald-800">
                  <dt>Long-stay discount ({quote.long_stay_discount.percent}% off {quote.long_stay_discount.min_nights}+ nights)</dt>
                  <dd>−{formatNaira(quote.long_stay_discount.amount)}</dd>
                </div>
              )}
              {Number(quote.cleaning_fee) > 0 && <div className="flex justify-between gap-2"><dt>Cleaning fee</dt><dd>{formatNaira(quote.cleaning_fee)}</dd></div>}
              {Number(quote.caution_fee) > 0 && (
                <div className="flex justify-between gap-2">
                  <dt>Caution fee <span className="text-emerald-800">(refundable after check-out)</span></dt>
                  <dd>{formatNaira(quote.caution_fee)}</dd>
                </div>
              )}
              {serviceFee > 0 && <div className="flex justify-between gap-2"><dt>Service fee</dt><dd>{formatNaira(serviceFee)}</dd></div>}
              <div className="flex justify-between gap-2 border-t pt-1 font-bold">
                <dt>Total</dt>
                <dd>{formatNaira(onlinePaymentsEnabled ? payKobo / 100 : quote.total)}</dd>
              </div>
              {quote.deposit_percent && quote.deposit_due && quote.balance_due && (
                <p className="pt-1 text-xs text-brand-textMuted">
                  The host asks for a {quote.deposit_percent}% deposit ({formatNaira(quote.deposit_due)}) to secure the dates. The balance of {formatNaira(quote.balance_due)} is due before you arrive.
                </p>
              )}
            </dl>
          ) : quote && !quote.available ? (
            <p role="alert" className="text-red-800">{TAKEN}</p>
          ) : (
            <p>About {formatNaira(estimate.total)} for {estimate.nights} night{estimate.nights === 1 ? "" : "s"}. Checking the exact price…</p>
          )}
        </section>
      )}

      {(info.long_stay_discounts?.length || info.requires_id) && (
        <ul className="space-y-1 text-xs text-brand-textMuted">
          {info.long_stay_discounts?.map((d) => <li key={d.min_nights}>Stay {d.min_nights}+ nights and save {d.percent}%.</li>)}
          {info.requires_id && <li>The host will ask for a photo of your ID before sharing the address.</li>}
        </ul>
      )}

      {info.house_rules && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">House rules</summary>
          <p className="whitespace-pre-wrap text-slate-700">{info.house_rules}</p>
        </details>
      )}

      <div className="space-y-2">
        <input aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100}
          autoComplete="name" className="min-h-12 w-full rounded-xl border px-3" />
        <input aria-label="Phone number" placeholder={onlinePaymentsEnabled ? "Phone number" : "Phone number (WhatsApp)"} value={phone}
          onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" maxLength={20} className="min-h-12 w-full rounded-xl border px-3" />
        {!onlinePaymentsEnabled && (
          <input aria-label="Email (optional)" placeholder="Email (optional)" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" maxLength={255} className="min-h-12 w-full rounded-xl border px-3" />
        )}
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {hint && !error && <p className="text-sm text-slate-600">{hint}</p>}
      <button type="button" disabled={!canSubmit} onClick={() => void submit()}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
        {submitting ? "Sending…" : onlinePaymentsEnabled ? "Pay and secure your dates" : "Request to book"}
      </button>
      <p className="text-xs text-slate-500">
        {onlinePaymentsEnabled
          ? "Your dates are held while you pay. The address is shared after payment."
          : "No payment is taken here. Your dates are held for 2 hours while the host sends your invoice. The address is shared after payment."}
      </p>
    </div>
  );
}

/** Distinct seasonal price labels used in a quote (e.g. "Detty December"). */
function specialNights(quote: StayQuote): string[] {
  return [...new Set(quote.nightly.flatMap((n) => (n.rule ? [n.rule] : [])))];
}
