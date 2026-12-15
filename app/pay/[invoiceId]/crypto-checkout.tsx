"use client";

import { useState } from "react";
import { coins, coinAmount, isCoin, type Coin } from "@/lib/crypto-checkout";

type Instructions = { reference: string; address?: string; amount?: string; state: string };

export function CryptoCheckout({ assets, reserved, invoiceId, apiBaseUrl, onReserve, disabled }: {
  assets: string[]; reserved?: string | null; invoiceId: string; apiBaseUrl: string;
  onReserve: (coin: Coin) => void; disabled: boolean;
}) {
  const options = assets.filter(isCoin).filter(coin => !reserved || reserved === coin);
  const [choice, setChoice] = useState<Coin>();
  const [result, setResult] = useState<Instructions>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const coin = choice && options.includes(choice) ? choice : options[0];
  if (!coin) return <p role="alert">Crypto checkout is paused. Do not send funds.</p>;

  async function start(asset: Coin) {
    setBusy(true);
    setResult(undefined);
    setFailed(false);
    onReserve(asset);
    try {
      const response = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/crypto/${asset}`, {
        method: "POST", cache: "no-store",
      });
      if (!response.ok) throw new Error("Checkout unavailable");
      const data = await response.json();
      if (data.asset !== asset || typeof data.reference !== "string" || !data.reference.startsWith(`SUOOPS-${asset}-`)) {
        throw new Error("Reservation mismatch");
      }
      const { state, reference, address, estimated_units: units } = data;
      if (state !== "awaiting_deposit") {
        setResult({ state, reference });
      } else {
        if (data.chain !== coins[asset].chain || !Number.isSafeInteger(units) || units <= 0 ||
            typeof address !== "string" || !(asset === "BTC"
              ? /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[qp][a-z0-9]{38,58})$/
              : /^0x[0-9a-f]{40}$/i).test(address)) throw new Error("Invalid deposit instructions");
        setResult({ state, reference, address, amount: coinAmount(units, asset) });
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <section className="mb-5 space-y-3 rounded-xl border p-4 text-sm">
    <h3 className="font-semibold">Pay with cryptocurrency</h3>
    <fieldset disabled={busy || disabled || Boolean(reserved)} className="space-y-2">
      <legend className="mb-2">Choose a coin and network</legend>
      {options.map(asset => <label key={asset} className="flex items-center gap-2 rounded-lg border p-3">
        <input type="radio" name="crypto-asset" checked={coin === asset} onChange={() => setChoice(asset)} />
        {coins[asset].label}
      </label>)}
    </fieldset>
    {!reserved && <p>Continuing locks this invoice to {coins[coin].label}. You won’t be able to switch payment methods.</p>}
    <p>We check the exchange rate again after confirmation. If the deposit falls short, we’ll review it before marking the invoice paid.</p>
    {failed && <p role="alert">Could not verify payment instructions. Do not send funds. Refresh the invoice to check the reservation.</p>}
    {result && <div role="status" className="space-y-2 break-all">
      {result.address ? <>
        <strong>Estimated amount: {result.amount}</strong>
        <p>Send only {coins[coin].label} to this address. Other transfers may be lost.</p>
        <code>{result.address}</code>
      </> : <p>{result.state === "deposit_received" ? "Deposit recorded. Awaiting review." : "No new payment instructions."} Do not send more funds.</p>}
      <p>Reference: {result.reference}</p>
    </div>}
    <button type="button" disabled={busy || disabled} onClick={() => start(coin)}
      className="w-full rounded-lg border border-brand-jade p-3 font-semibold text-brand-jade disabled:opacity-60">
      {busy ? "Checking…" : result ? `Check ${coin} status` : `Continue with ${coin}`}
    </button>
  </section>;
}
