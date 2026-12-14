"use client";

import { useRef, useState } from "react";
import { apiClient } from "@/api/client";
import type { LineDraft } from "./invoice-line-items";

interface Quote {
  gross_kobo: number;
  processor_kobo: number;
  platform_kobo: number;
  net_kobo: number;
}

export interface InternationalFees extends Quote {
  credit_kobo: number;
}

function naira(kobo: number) {
  return `₦${Math.floor(kobo / 100).toLocaleString("en-NG")}.${String(kobo % 100).padStart(2, "0")}`;
}

function Breakdown({ fees, credit }: { fees: Quote; credit?: number }) {
  const rows = [
    [credit === undefined ? "Recommended price" : "Gross payment", naira(fees.gross_kobo)],
    ["Processor fee", `−${naira(fees.processor_kobo)}`],
    ["Platform fee", `−${naira(fees.platform_kobo)}`],
    ...(credit === undefined ? [] : [["Already covered", `+${naira(credit)}`]]),
    [credit === undefined ? "You keep after all fees" : "Remaining payout", naira(fees.net_kobo)],
  ];
  return (
    <dl className="space-y-1 text-sm tabular-nums">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-1 last:border-t last:pt-2 last:font-semibold">
          <dt>{label}</dt><dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InternationalSettlement({ fees, released }: { fees: InternationalFees; released: boolean }) {
  return (
    <details className="my-3 rounded-lg bg-white p-3 text-sm">
      <summary className="cursor-pointer font-semibold">
        International card · {released ? "Settlement receipt" : "Fee breakdown"}
      </summary>
      <div className="mt-3"><Breakdown fees={fees} credit={fees.credit_kobo} /></div>
      <p className="mt-2 text-xs text-brand-textMuted">
        Wallet fees paid in advance or storefront fees already covered are credited so you don’t pay twice.
      </p>
    </details>
  );
}

function parseTarget(input: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(".");
  const kobo = Number(whole + fraction.padEnd(2, "0"));
  return Number.isSafeInteger(kobo) && kobo > 0 ? kobo : null;
}

export function InternationalCalculator({ lines, onApply, busy }: {
  lines: LineDraft[];
  onApply: (price: number) => void;
  busy: boolean;
}) {
  const [target, setTarget] = useState("");
  const [amex, setAmex] = useState(false);
  const [result, setResult] = useState<{ quote: Quote; lines: LineDraft[] } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const request = useRef(0);
  const kobo = parseTarget(target);
  const quote = result?.lines === lines ? result.quote : null;
  const eligible = lines.length === 1 && lines[0].quantity === 1 && lines[0].product_id == null;

  function invalidate() {
    request.current++;
    setResult(null);
    setState("idle");
  }

  async function calculate() {
    if (!kobo || busy) return;
    const id = ++request.current;
    setResult(null);
    setState("loading");
    try {
      const { data } = await apiClient.get<Quote>("/invoices/international-quote", {
        params: { target_kobo: kobo, amex },
      });
      if (id !== request.current) return;
      const { gross_kobo: gross, processor_kobo: processor, platform_kobo: platform, net_kobo: net } = data;
      if (![gross, processor, platform, net].every(n => Number.isSafeInteger(n) && n >= 0)
        || net < kobo || gross - processor - platform !== net
        || Math.round((gross / 100) * 100) !== gross) {
        throw new Error("Invalid quote");
      }
      setResult({ quote: data, lines });
      setState("idle");
    } catch {
      if (id === request.current) setState("error");
    }
  }

  return (
    <details className="rounded-lg border border-brand-border p-3 text-sm text-brand-text">
      <summary className="cursor-pointer font-semibold">International card calculator (NGN)</summary>
      <div className="mt-3 space-y-3">
        <p>Enter what you want to keep after all fees, including any prepaid wallet fee. That fee is credited at settlement, so your bank payout may be higher.</p>
        <label className="block">Target after fees (₦)
          <input inputMode="decimal" value={target}
            className="mt-1 block w-full rounded-lg border border-brand-border px-3 py-2"
            onChange={e => { invalidate(); setTarget(e.target.value); }}
            onKeyDown={e => {
              if (e.key === "Enter") { e.preventDefault(); void calculate(); }
            }} />
        </label>
        {target && !kobo && <p role="alert">Enter a positive naira amount with up to two decimal places.</p>}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={amex} onChange={e => { invalidate(); setAmex(e.target.checked); }} />
          American Express (Amex)
        </label>
        <button type="button" className="font-semibold text-brand-jadeText underline disabled:opacity-50"
          disabled={!kobo || busy || state === "loading"} onClick={calculate}>
          {state === "loading" ? "Calculating…" : "Calculate price"}
        </button>
        {state === "error" && <p role="alert">Could not get a valid quote. Please try again.</p>}
        {quote && <>
          <Breakdown fees={quote} />
          <p>This estimate depends on the card used. Applying it changes the invoice price for every payment method, including domestic payments.</p>
          {eligible ? (
            <button type="button" disabled={busy} className="rounded-lg bg-brand-primary px-3 py-2 font-semibold text-white"
              onClick={() => { onApply(quote.gross_kobo / 100); invalidate(); }}>
              Apply recommended price
            </button>
          ) : <p>Adjust prices manually. Apply is only available for one non-inventory item with quantity 1.</p>}
        </>}
      </div>
    </details>
  );
}
