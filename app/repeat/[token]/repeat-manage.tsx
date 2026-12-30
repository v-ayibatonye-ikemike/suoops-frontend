"use client";

import { useEffect, useState } from "react";
import {
  actOnPublicRepeat, getPublicRepeat, lagosDate, naira, type PublicRepeat,
} from "@/api/repeat-orders";

type Load = { state: "loading" } | { state: "missing" } | { state: "error" } | { state: "ready"; repeat: PublicRepeat };

export function RepeatManage({ token }: { token: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getPublicRepeat(token)
      .then(repeat => live && setLoad(repeat ? { state: "ready", repeat } : { state: "missing" }))
      .catch(() => live && setLoad({ state: "error" }));
    return () => { live = false; };
  }, [token]);

  const act = async (action: "skip" | "stop") => {
    if (action === "stop" && !window.confirm("Stop this repeat order? No more orders or invoices will be created.")) return;
    setBusy(true);
    setError(null);
    try {
      const { message: text, ...repeat } = await actOnPublicRepeat(token, action);
      setLoad({ state: "ready", repeat });
      setMessage(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't update. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const shell = (body: React.ReactNode) =>
    <main className="mx-auto max-w-md space-y-4 px-4 py-8 text-brand-text">{body}</main>;
  if (load.state === "loading") return shell(<p role="status">Loading your repeat order…</p>);
  if (load.state === "missing") return shell(<p>This repeat order link isn&apos;t valid. Ask the store for a new one.</p>);
  if (load.state === "error") return shell(<p role="alert">Unable to load this repeat order right now. Try again shortly.</p>);

  const { repeat } = load;
  const latest = repeat.latest_request;
  const button = "min-h-12 w-full rounded-xl px-4 font-semibold disabled:opacity-50";
  return shell(<>
    <p className="text-sm text-slate-600">{repeat.store.name}</p>
    <h1 className="text-2xl font-bold">Your repeat order</h1>
    <section className="space-y-1 rounded-2xl bg-white p-4 text-sm">
      <p className="font-semibold">{repeat.interval_label}{repeat.status === "paused" ? " · Paused" : repeat.status === "stopped" ? " · Stopped" : ""}</p>
      {repeat.status === "pending" && repeat.status_note && <p className="font-medium text-amber-800">{repeat.status_note}</p>}
      <ul className="list-disc pl-5">{repeat.items.map(item => <li key={item}>{item}</li>)}</ul>
      {repeat.status === "active" && <p>Next order: <strong>{lagosDate(repeat.next_run_on)}</strong></p>}
      <p className="text-slate-600">Each repeat uses that day&apos;s prices and comes with its own invoice, sent to you by WhatsApp or email.</p>
    </section>
    {latest && <section className="space-y-1 rounded-2xl bg-white p-4 text-sm">
      <h2 className="font-semibold">Latest order{latest.run_on ? ` · ${lagosDate(latest.run_on)}` : ""}</h2>
      <ul>{latest.lines.map((line, i) => <li key={i}>{line.quantity} × {line.description}</li>)}</ul>
      <p>Total: <strong>{naira(latest.amount)}</strong></p>
      <a className="text-brand-jadeText underline" href={latest.tracking_url}>Track this order</a>
    </section>}
    {repeat.pay_url && <a href={repeat.pay_url} className={`${button} flex items-center justify-center bg-brand-evergreen text-white`}>View and pay invoice</a>}
    {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">{message}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {repeat.can_skip && <button type="button" disabled={busy} onClick={() => void act("skip")} className={`${button} border border-slate-300`}>Skip the next order</button>}
    {repeat.can_stop && <button type="button" disabled={busy} onClick={() => void act("stop")} className={`${button} text-red-700`}>Stop repeat orders</button>}
  </>);
}
