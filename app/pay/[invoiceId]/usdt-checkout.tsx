"use client";

import { useState } from "react";
import { formatUsdt } from "@/lib/invoice-usdt";

export function UsdtCheckout({ apiBaseUrl, invoiceId, fixedCents }: {
  apiBaseUrl: string; invoiceId: string; fixedCents?: number;
}) {
  const [result, setResult] = useState<{
    state: string; reference: string; address?: string; estimated_usdt_units?: number; chain?: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function check() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/usdt`, {
        method: "POST", cache: "no-store",
      });
      if (!response.ok) throw new Error("USDT checkout unavailable");
      setResult(await response.json());
    } catch {
      setResult(undefined);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const showAddress = result?.state === "awaiting_deposit" && result.chain === "ethereum"
    && result.address && typeof result.estimated_usdt_units === "number"
    && (fixedCents === undefined || (Number.isSafeInteger(fixedCents) && fixedCents > 0
      && Number.isSafeInteger(result.estimated_usdt_units)
      && result.estimated_usdt_units === fixedCents * 10_000));
  return <section className="space-y-3 text-sm accent-emerald-700">
    <strong>Pay with USDT on Ethereum</strong>
    {fixedCents === undefined ? <p>Starting USDT checkout reserves this invoice for USDT. The amount is an estimate.
      The exchange rate is checked again after confirmation; a shortfall requires review.</p>
      : <p>The seller’s protection fee is deducted after conversion to NGN. Do not add it to your payment.</p>}
    {failed && <p role="alert">Could not load USDT instructions. Do not send funds. Check the status again.</p>}
    {result && <div role="status" className="break-all">
      {showAddress ? <>
        {fixedCents === undefined
          ? <p>Estimated amount: {((result.estimated_usdt_units ?? 0) / 1_000_000).toFixed(6)} USDT</p>
          : <p>Send exactly {formatUsdt(fixedCents)}</p>}
        <p>Use the Ethereum network only.</p>
        <code>{result.address}</code>
      </> : <p>{result.state === "deposit_received"
        ? "Deposit recorded. Payment is not yet confirmed."
        : "No new deposit instructions are available. Do not send more funds."}</p>}
      <p>Reference: {result.reference}</p>
    </div>}
    <button type="button" disabled={busy} onClick={check} className="sticky bottom-3 w-full rounded-xl bg-emerald-700 p-4 text-base font-semibold text-white disabled:opacity-60 md:static">
      {busy ? "Checking..." : result ? "Check USDT status" : "Continue with USDT"}
    </button>
  </section>;
}
