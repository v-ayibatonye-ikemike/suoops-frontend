"use client";

import { useCallback, useEffect, useState } from "react";

import {
  getPublicGroup, joinGroup, naira, type JoinResult, type PublicGroup,
} from "@/api/group-orders";

const storageKey = (token: string) => `suoops:group:${token}`;

function savedJoin(token: string): JoinResult | null {
  try {
    const raw = window.localStorage.getItem(storageKey(token));
    return raw ? (JSON.parse(raw) as JoinResult) : null;
  } catch {
    return null;
  }
}

export function GroupJoin({ token }: { token: string }) {
  const [group, setGroup] = useState<PublicGroup | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "error" | "ready">("loading");
  const [joined, setJoined] = useState<JoinResult | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", option: "", quantity: "1" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await getPublicGroup(token);
      if (!body) return setState("missing");
      setGroup(body);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [token]);

  useEffect(() => {
    setJoined(savedJoin(token));
    void load();
  }, [load, token]);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm(current => ({ ...current, [key]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await joinGroup(token, {
        name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() || null,
        option: form.option || null, quantity: Number(form.quantity) || 1,
      });
      setJoined(result);
      try {
        window.localStorage.setItem(storageKey(token), JSON.stringify(result));
      } catch {
        // Private browsing: the pay link is still shown on screen.
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't join. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (state !== "ready" || !group) {
    return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">
        {state === "loading" ? "Loading group order…" : state === "missing" ? "Group order not found" : "Couldn’t load this group order"}
      </h1>
      {state === "missing" && <p className="mt-2 text-sm text-slate-600">Check that you opened the full link, or ask the organiser for it again.</p>}
      {state === "error" && <button className="mx-auto mt-4 min-h-11 underline" onClick={() => void load()}>Try again</button>}
    </main>;
  }

  const name = group.store.name;
  const quantity = Math.max(1, Number(form.quantity) || 1);
  const field = "mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal";
  const maxQuantity = Math.min(50, group.available ?? 50);
  return <main className="mx-auto min-h-screen max-w-md space-y-5 px-4 py-8 text-slate-900">
    <header className="flex items-center gap-3">
      <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-lg font-bold text-white">{name[0]?.toUpperCase()}</div>
      <div className="min-w-0">
        <p className="break-words font-semibold">{name}</p>
        <p className="text-xs text-slate-500">Group order{group.organiser_name ? ` · organised by ${group.organiser_name}` : ""}</p>
      </div>
    </header>

    <section aria-labelledby="group-title" className="rounded-2xl border p-5">
      <h1 id="group-title" className="text-2xl font-bold break-words">{group.title}</h1>
      {group.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{group.description}</p>}
      <p className="mt-3 text-lg font-semibold">{naira(group.unit_price)} <span className="text-sm font-normal text-slate-600">each</span></p>
      <p className="mt-1 text-sm text-slate-600">
        {group.joined} {group.joined === 1 ? "person has" : "people have"} joined
        {group.deadline_label ? ` · join by ${group.deadline_label}` : ""}
      </p>
      {group.available !== null && group.available > 0 && group.available <= 10 && <p className="mt-1 text-sm text-amber-800">Only {group.available} left</p>}
    </section>

    {joined ? <section aria-labelledby="your-order" className="space-y-3 rounded-2xl bg-emerald-50 p-5">
      <h2 id="your-order" className="text-lg font-semibold">{joined.already_joined ? "You’ve already joined" : "You’re in!"}</h2>
      <p className="text-sm">
        {joined.quantity} × {group.title}{joined.option ? ` (${joined.option})` : ""} · <strong>{naira(joined.amount)}</strong>
      </p>
      <p className="text-sm">This is your own invoice. Pay it to confirm your order. Save this link to come back to it.</p>
      <a href={joined.pay_url} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-slate-900 px-4 font-semibold text-white">
        Pay {naira(joined.amount)}
      </a>
      <button type="button" className="min-h-11 text-sm underline" onClick={() => {
        setJoined(null);
        try { window.localStorage.removeItem(storageKey(token)); } catch { /* ignore */ }
      }}>Join for someone else</button>
    </section>
      : group.state !== "open" ? <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
        {group.state === "closed" ? "This group order has closed." : "The deadline for this group order has passed."} Contact the organiser or {name} if you still need to join.
      </p>
        : group.available === 0 ? <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">This item is sold out.</p>
          : <form onSubmit={event => void submit(event)} className="space-y-3" aria-labelledby="join-title">
            <h2 id="join-title" className="text-lg font-semibold">Join this group order</h2>
            <label className="block text-sm font-medium">Your name
              <input required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={set("name")} className={field} />
            </label>
            <label className="block text-sm font-medium">Phone number (WhatsApp)
              <input required type="tel" inputMode="tel" maxLength={24} autoComplete="tel" value={form.phone} onChange={set("phone")} className={field} placeholder="0803 123 4567" />
            </label>
            <label className="block text-sm font-medium">Email (optional)
              <input type="email" maxLength={255} autoComplete="email" value={form.email} onChange={set("email")} className={field} />
            </label>
            {group.options.length > 0 && <label className="block text-sm font-medium">Option
              <select required value={form.option} onChange={set("option")} className={field}>
                <option value="">Choose an option</option>
                {group.options.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>}
            <label className="block text-sm font-medium">Quantity
              <input required type="number" min={1} max={maxQuantity} inputMode="numeric" value={form.quantity} onChange={set("quantity")} className={field} />
            </label>
            <p className="text-sm">Total: <strong>{naira(Number(group.unit_price) * quantity)}</strong></p>
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
            <button type="submit" disabled={busy} className="min-h-12 w-full rounded-xl bg-slate-900 px-4 font-semibold text-white disabled:opacity-50">
              {busy ? "Joining…" : "Join and get my invoice"}
            </button>
            <p className="text-xs text-slate-500">You get your own invoice and pay link. Other members can’t see your details.</p>
          </form>}

    {group.store.slug && <a className="inline-flex min-h-11 items-center text-sm underline" href={`/store/${encodeURIComponent(group.store.slug)}`}>Visit {name}</a>}
  </main>;
}
