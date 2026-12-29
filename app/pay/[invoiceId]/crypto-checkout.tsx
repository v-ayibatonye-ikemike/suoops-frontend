"use client";

import { useRef, useState } from "react";
import { coins, coinAmount, isCoin, type Coin } from "@/lib/crypto-checkout";

type Instructions = { asset: Coin; reference: string; address?: string; amount?: string; state: string; total?: string };

export function CryptoCheckout({ assets, reserved, invoiceId, apiBaseUrl, onReserve, disabled }: {
  assets: string[]; reserved?: string | null; invoiceId: string; apiBaseUrl: string;
  onReserve: (coin?: Coin) => void; disabled: boolean;
}) {
  const options = assets.filter(isCoin).filter(coin => !reserved || reserved === coin);
  const [choice, setChoice] = useState<Coin>();
  const [result, setResult] = useState<Instructions>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [conflict, setConflict] = useState("");
  const [declined, setDeclined] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const pending = useRef(false);
  const coin = choice && options.includes(choice) ? choice : options[0];
  if (!coin) return <p role="alert">Crypto checkout is paused. Do not send funds.</p>;

  async function start(asset: Coin) {
    if (pending.current || disabled) return;
    pending.current = true;
    setCopyMessage("");
    setBusy(true);
    setResult(undefined);
    setFailed(false);
    setConflict("");
    setDeclined(false);
    onReserve(asset);
    try {
      const response = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}/crypto/${asset}`, {
        method: "POST", cache: "no-store",
      });
      if (response.status === 422 && !reserved) {
        const refresh = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}`, {
          cache: "no-store",
        });
        if (!refresh.ok) throw new Error("Reservation check failed");
        const latest = await refresh.json();
        if (latest.invoice_id === invoiceId && latest.status === "pending" &&
            latest.usdt_checkout_reserved === false && latest.crypto_reserved_asset === null) {
          onReserve(undefined);
          setDeclined(true);
          return;
        }
      }
      if (response.status === 409) {
        const failure = await response.json().catch(() => null);
        if (typeof failure?.detail === "string") {
          onReserve(undefined);
          setConflict(failure.detail);
          return;
        }
      }
      if (!response.ok) throw new Error("Checkout unavailable");
      const data = await response.json();
      if (data.asset !== asset || typeof data.reference !== "string" || !data.reference.startsWith(`SUOOPS-${asset}-`)) {
        throw new Error("Reservation mismatch");
      }
      const { state, reference, address, estimated_units: units } = data;
      if (state !== "awaiting_deposit") {
        setResult({ asset, state, reference });
      } else {
        if (data.chain !== coins[asset].chain || !Number.isSafeInteger(units) || units <= 0 ||
            typeof address !== "string" || !(asset === "BTC"
              ? /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[qp][a-z0-9]{38,58})$/
              : /^0x[0-9a-f]{40}$/i).test(address)) throw new Error("Invalid deposit instructions");
        if (!Number.isSafeInteger(data.amount_kobo) || data.amount_kobo <= 0) throw new Error("Missing checkout total");
        const total = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(data.amount_kobo / 100);
        setResult({ asset, state, reference, address, amount: coinAmount(units, asset), total });
      }
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className="space-y-3 text-sm accent-emerald-700">
    <h3 className="font-semibold">Pay with cryptocurrency</h3>
    <fieldset disabled={busy || disabled || Boolean(reserved)} className="space-y-2">
      <legend className="mb-2">Choose a coin and network</legend>
      {options.map(asset => <label key={asset} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
        <input type="radio" name="crypto-asset" checked={coin === asset} onChange={() => setChoice(asset)} />
        {coins[asset].label}
      </label>)}
    </fieldset>
    {!reserved && <p>Continuing locks this invoice to {coins[coin].label}. You won’t be able to switch payment methods.</p>}
    <p>We check the exchange rate again after confirmation. If the deposit falls short, we’ll review it before marking the invoice paid.</p>
    {conflict && <p role="alert">{conflict}</p>}
    {failed && <p role="alert">Could not verify payment instructions. Do not send funds. Refresh the invoice to check the reservation.</p>}
    {declined && <p role="alert">This coin is unavailable for this amount. No payment started. Choose another option.</p>}
    {result?.asset === coin && <div role="status" className="space-y-2 break-words">
      {result.address ? <>
        <p>Checkout total: {result.total}</p>
        <strong className="block tabular-nums">Estimated amount: {result.amount}</strong>
        <p>Send only {coins[coin].label} to this address. Other transfers may be lost.</p>
        <code className="block select-all break-all rounded-lg bg-slate-100 p-3" dir="ltr">{result.address}</code>
        <button type="button" className="min-h-11 font-semibold underline" onClick={async () => {
          if (!result.address) return;
          try {
            await navigator.clipboard.writeText(result.address);
            setCopyMessage("Address copied. Check it in your wallet before sending.");
          } catch {
            setCopyMessage("Could not copy. Select the address above and copy it manually.");
          }
        }}>Copy {coin} address</button>
        {copyMessage && <p>{copyMessage}</p>}
      </> : <p>{result.state === "deposit_received" ? "Deposit recorded. Awaiting review." : "No new payment instructions."} Do not send more funds.</p>}
      <p>Reference: {result.reference}</p>
    </div>}
    <button type="button" disabled={busy || disabled} onClick={() => start(coin)}
      className="sticky bottom-3 w-full rounded-xl bg-emerald-700 p-4 text-base font-semibold text-white disabled:opacity-60 md:static">
      {busy ? "Checking…" : result ? `Check ${coin} status` : `Continue with ${coin}`}
    </button>
  </section>;
}
