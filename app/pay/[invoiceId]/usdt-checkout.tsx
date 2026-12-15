"use client";

import { useState } from "react";

export function UsdtCheckout({ apiBaseUrl, invoiceId }: { apiBaseUrl: string; invoiceId: string }) {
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
    && result.address && typeof result.estimated_usdt_units === "number";
  return <section className="mb-5 space-y-3 rounded-xl border p-4 text-sm">
    <strong>Pay with USDT on Ethereum</strong>
    <p>Starting USDT checkout reserves this invoice for USDT. The amount is an estimate.
      The exchange rate is checked again after confirmation; a shortfall requires review.</p>
    {failed && <p role="alert">Could not load USDT instructions. Do not send funds. Check the status again.</p>}
    {result && <div role="status" className="break-all">
      {showAddress ? <>
        <p>Estimated amount: {((result.estimated_usdt_units ?? 0) / 1_000_000).toFixed(6)} USDT</p>
        <p>Use the Ethereum network only.</p>
        <code>{result.address}</code>
      </> : <p>{result.state === "deposit_received"
        ? "Deposit recorded. Payment is not yet confirmed."
        : "No new deposit instructions are available. Do not send more funds."}</p>}
      <p>Reference: {result.reference}</p>
    </div>}
    <button type="button" disabled={busy} onClick={check} className="rounded-lg border px-3 py-2">
      {busy ? "Checking..." : result ? "Check USDT status" : "Continue with USDT"}
    </button>
  </section>;
}
