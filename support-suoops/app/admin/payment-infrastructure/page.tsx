"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminAuth } from "../auth-context";

const endpoint = `${process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com"}/admin/payment-infrastructure`;
type Action = "load" | "otp" | "submit" | "check";
type Result = {
  enabled: boolean;
  amount_kobo: number;
  fee_kobo: number;
  balance_kobo: number | null;
  reference: string | null;
  status: string;
  checked_at: string | null;
};
const naira = (kobo: number) => (kobo / 100).toLocaleString("en-NG", { style: "currency", currency: "NGN" });
const button = "min-h-12 rounded-xl bg-emerald-900 px-4 font-semibold text-white disabled:opacity-50";

export default function Infrastructure() {
  const { user, authFetch } = useAdminAuth();
  const [data, setData] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState(false);
  const [code, setCode] = useState("");
  const running = useRef(false);
  const allowed = user?.is_super_admin === true;

  const request = useCallback(async (action: Action, otp?: string) => {
    if (!allowed || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setCode("");
    setChallenge(false);
    if (action === "submit" || action === "load") setData(null);
    try {
      const response = await authFetch(action === "load" ? endpoint : `${endpoint}/${action}`, {
        method: action === "load" ? "GET" : "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: action === "submit" ? JSON.stringify({ otp, confirmation: "NGN100-UBA-8294" }) : undefined,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result?.detail === "string" ? result.detail : "Request failed.");
      if (action === "otp" && result?.ok === true) setChallenge(true);
      else if (result?.amount_kobo === 10000 && Number.isSafeInteger(result.fee_kobo) && typeof result.status === "string") {
        setData(result);
      } else throw new Error("Unexpected payout response.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Request failed.";
      setError(action === "submit" ? `${message} Reload status before taking any further action.` : message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [allowed, authFetch]);

  useEffect(() => { if (allowed) void request("load"); }, [allowed, request]);
  if (!user) return null;
  if (!allowed) return <p role="alert">Super-admin access required.</p>;
  return <main className="mx-auto max-w-xl space-y-5 p-4 text-slate-900">
    <h1 className="text-2xl font-bold">Payment Infrastructure</h1>
    <section className="space-y-4 rounded-2xl border bg-white p-5">
      <h2 className="font-semibold">Paystack · One-time live transfer</h2>
      <p>SUOOPS LTD · UBA ending 8294</p>
      <p>This sends real money. It tests outgoing transfers only, not settlement of customer payments.</p>
      {busy && <p role="status">Working…</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {data?.reference ? <>
        <p role="status">Last recorded status: <strong>{data.status}</strong></p>
        <p className="break-all text-sm">{data.reference}</p>
        {data.checked_at && <p>Checked {new Date(data.checked_at).toLocaleString()}</p>}
        <p>The test is locked. Checking status cannot send another transfer.</p>
        <button className={button} disabled={busy} onClick={() => void request("check")}>Check transfer status</button>
      </> : data?.enabled === true && data.status === "unused" && data.balance_kobo !== null ? <>
        <p>Available balance: <strong>{naira(data.balance_kobo)}</strong></p>
        <p>{naira(data.amount_kobo)} plus an estimated {naira(data.fee_kobo)} transfer fee</p>
        {data.balance_kobo < data.amount_kobo + data.fee_kobo ? <p>Insufficient balance including fees.</p>
          : challenge ? <div className="space-y-3">
            <label className="block">Confirmation code sent to your admin email
              <input className="mt-2 block min-h-12 w-full rounded-xl border p-3" inputMode="numeric"
                autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value)} />
            </label>
            <button className={button} disabled={busy || !/^\d{6}$/.test(code)}
              onClick={() => void request("submit", code)}>Confirm ₦100 live transfer</button>
            <button className="ml-3 min-h-11" onClick={() => { setChallenge(false); setCode(""); }}>Cancel</button>
          </div> : <button className={button} disabled={busy} onClick={() => void request("otp")}>Email confirmation code</button>}
      </> : data && <p>Live test disabled. Company payout configuration required.</p>}
      {!challenge && !data?.reference && <button className="block min-h-11 underline" disabled={busy}
        onClick={() => void request("load")}>Reload status</button>}
    </section>
  </main>;
}
