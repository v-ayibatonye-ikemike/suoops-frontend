"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TYPES = [
  { value: "physical", label: "Product (pickup or delivery)" },
  { value: "service", label: "Service (bookable)" },
  { value: "digital", label: "Digital" },
];
const ACTIONS: Record<string, string> = {
  consent: "Owner agreement recorded",
  storefront: "Page settings updated",
  logo: "Logo uploaded",
  product: "Product added",
  products_bulk: "Products added from list",
  product_image: "Product photo uploaded",
  handover: "Link sent to owner",
};

type Hours = Record<string, { open: string; close: string }>;
type Product = { id: number; name: string; price: string; fulfilment_type: string; image_url: string | null };
type Summary = {
  business: { id: number; name: string; business_name: string | null; has_phone: boolean; has_email: boolean; logo_url: string | null };
  storefront: {
    enabled: boolean; link_active: boolean; slug: string | null; link: string | null; description: string | null;
    address: string | null; city: string | null; state: string | null; hours: Hours | null; announcement: string | null;
    suggestions: string[];
  };
  products: Product[];
  consent: { admin_email: string; note: string; expires_at: string } | null;
  log: { action: string; admin_email: string; detail: Record<string, unknown>; created_at: string }[];
  created?: number;
  skipped?: string[];
  sent_via?: string;
};

const naira = (v: string) => `₦${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
const input = "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";
const button = "rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

export function ConciergeSetup({ businessId }: { businessId: number }) {
  const { token, authFetch } = useAdminAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [note, setNote] = useState("");
  const [page, setPage] = useState({ slug: "", description: "", address: "", city: "", state: "", announcement: "" });
  const [hours, setHours] = useState<Hours>({});
  const [item, setItem] = useState({ name: "", price: "", fulfilment_type: "physical", description: "" });
  const [list, setList] = useState("");
  const [listType, setListType] = useState("physical");

  const load = useCallback((next: Summary) => {
    setData(next);
    const s = next.storefront;
    setPage({
      slug: s.slug ?? "", description: s.description ?? "", address: s.address ?? "",
      city: s.city ?? "", state: s.state ?? "", announcement: s.announcement ?? "",
    });
    setHours(s.hours ?? {});
  }, []);

  const call = useCallback(async (path: string, init?: RequestInit): Promise<Summary | null> => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await authFetch(`${API}/admin/concierge/${businessId}${path}`, init);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = (body as { detail?: unknown }).detail;
        setError(typeof detail === "string" ? detail : "That didn't save. Check the details and try again.");
        return null;
      }
      load(body as Summary);
      return body as Summary;
    } catch {
      setError("Couldn't reach SuoOps. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }, [authFetch, businessId, load]);

  useEffect(() => { if (token) void call(""); }, [token, call]);

  const json = (method: string, body: unknown): RequestInit =>
    ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const upload = (file: File): RequestInit => {
    const form = new FormData();
    form.append("file", file);
    return { method: "POST", body: form };
  };

  if (!data) return <p className="text-sm text-slate-500">{error || "Loading…"}</p>;
  const locked = !data.consent;
  const name = data.business.business_name || data.business.name;

  return <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Set up {name}</h1>
      <p className="text-slate-500">
        Build their order or booking page with them. Bank and payout details stay with the owner.
      </p>
      {data.storefront.link && <p className="mt-1 text-sm">
        Page: <a className="underline" href={data.storefront.link} target="_blank" rel="noopener noreferrer">{data.storefront.link}</a>
        {" · "}{data.storefront.link_active ? "Live" : data.storefront.enabled ? "Waiting for activation" : "Off"}
      </p>}
    </div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold text-slate-900">Owner agreement</h2>
      {data.consent ? <p className="mt-1 text-sm text-slate-600">
        Recorded by {data.consent.admin_email}: “{data.consent.note}”. Setup is open until {when(data.consent.expires_at)}.
      </p> : <form className="mt-2 space-y-2" onSubmit={e => { e.preventDefault(); void call("/consent", json("POST", { agreed: true, note })); }}>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
          The owner agreed to SuoOps setting up their page
        </label>
        <label className="block text-sm">How and when they agreed
          <textarea className={input} rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)}
            placeholder="e.g. Agreed on a WhatsApp call on 21 Dec" />
        </label>
        <button className={button} disabled={busy || !agreed || note.trim().length < 10}>Record agreement</button>
        <p className="text-xs text-slate-500">This unlocks setup for 48 hours. Every change is logged with your email.</p>
      </form>}
    </section>

    <fieldset disabled={locked || busy} className="space-y-6 disabled:opacity-60">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Page settings</h2>
        <form className="mt-2 grid gap-3 sm:grid-cols-2" onSubmit={e => {
          e.preventDefault();
          void call("/storefront", json("PATCH", { ...page, hours, enable: true })).then(r => r && setNotice("Page saved and turned on."));
        }}>
          <label className="text-sm">Page link name<input className={input} maxLength={60} value={page.slug} onChange={e => setPage({ ...page, slug: e.target.value })} /></label>
          <label className="text-sm">What they sell<input className={input} maxLength={160} value={page.description} onChange={e => setPage({ ...page, description: e.target.value })} /></label>
          <label className="text-sm">Address<input className={input} maxLength={200} value={page.address} onChange={e => setPage({ ...page, address: e.target.value })} /></label>
          <label className="text-sm">City<input className={input} maxLength={80} value={page.city} onChange={e => setPage({ ...page, city: e.target.value })} /></label>
          <label className="text-sm">State<input className={input} maxLength={80} value={page.state} onChange={e => setPage({ ...page, state: e.target.value })} /></label>
          <label className="text-sm">Announcement<input className={input} maxLength={200} value={page.announcement} onChange={e => setPage({ ...page, announcement: e.target.value })} placeholder="e.g. Order 3 days ahead" /></label>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium text-slate-900">Opening hours (bookings must fall inside these)</p>
            <div className="mt-1 grid gap-1">
              {DAYS.map((day, i) => {
                const key = String(i);
                const open = hours[key];
                return <div key={day} className="flex flex-wrap items-center gap-2 text-sm">
                  <label className="flex w-24 items-center gap-1">
                    <input type="checkbox" checked={!!open} onChange={e => {
                      const next = { ...hours };
                      if (e.target.checked) next[key] = { open: "09:00", close: "17:00" }; else delete next[key];
                      setHours(next);
                    }} />{day}
                  </label>
                  {open ? <>
                    <input aria-label={`${day} opens`} type="time" min="07:00" max="18:00" className="rounded border border-slate-200 px-2 py-1" value={open.open}
                      onChange={e => setHours({ ...hours, [key]: { ...open, open: e.target.value } })} />
                    <span>to</span>
                    <input aria-label={`${day} closes`} type="time" min="07:00" max="18:00" className="rounded border border-slate-200 px-2 py-1" value={open.close}
                      onChange={e => setHours({ ...hours, [key]: { ...open, close: e.target.value } })} />
                  </> : <span className="text-slate-400">Closed</span>}
                </div>;
              })}
            </div>
          </div>
          <div className="sm:col-span-2"><button className={button}>Save and turn on page</button></div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Logo</h2>
        <div className="mt-2 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {data.business.logo_url && <img src={data.business.logo_url} alt="Current logo" className="h-14 w-14 rounded-lg object-cover" />}
          <label className="text-sm underline">{data.business.logo_url ? "Replace logo" : "Upload logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
              onChange={e => { const f = e.target.files?.[0]; if (f) void call("/logo", upload(f)); }} />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Products and services</h2>
        <form className="mt-2 grid gap-2 sm:grid-cols-4" onSubmit={e => {
          e.preventDefault();
          void call("/products", json("POST", { ...item, price: item.price.replace(/,/g, "") }))
            .then(r => { if (r) setItem({ name: "", price: "", fulfilment_type: item.fulfilment_type, description: "" }); });
        }}>
          <label className="text-sm sm:col-span-2">Name<input className={input} required maxLength={200} value={item.name} onChange={e => setItem({ ...item, name: e.target.value })} /></label>
          <label className="text-sm">Price (₦)<input className={input} required inputMode="decimal" value={item.price} onChange={e => setItem({ ...item, price: e.target.value })} /></label>
          <label className="text-sm">Type<select className={input} value={item.fulfilment_type} onChange={e => setItem({ ...item, fulfilment_type: e.target.value })}>
            {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select></label>
          <label className="text-sm sm:col-span-3">Description (optional)<input className={input} maxLength={1000} value={item.description} onChange={e => setItem({ ...item, description: e.target.value })} /></label>
          <div className="flex items-end"><button className={button}>Add</button></div>
        </form>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium">Paste a price list</summary>
          <form className="mt-2 space-y-2" onSubmit={e => {
            e.preventDefault();
            void call("/products/bulk", json("POST", { text: list, fulfilment_type: listType })).then(r => {
              if (!r) return;
              setNotice(`${r.created} added.${r.skipped?.length ? ` Skipped lines without a price: ${r.skipped.join(", ")}` : ""}`);
              if (!r.skipped?.length) setList("");
            });
          }}>
            <textarea className={input} rows={5} maxLength={20000} value={list} onChange={e => setList(e.target.value)}
              placeholder={"Chocolate cake – 25000\nRed velvet: ₦18,500\nSmall chops 5k"} aria-label="Price list" />
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Type for every line" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" value={listType} onChange={e => setListType(e.target.value)}>
                {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <button className={button} disabled={!list.trim()}>Add all</button>
            </div>
          </form>
        </details>
        {data.products.length > 0 && <ul className="mt-3 divide-y divide-slate-100">
          {data.products.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image_url ? <img src={p.image_url} alt="" className="h-10 w-10 rounded object-cover" /> : <span className="h-10 w-10 rounded bg-slate-100" />}
              <span>{p.name} · {naira(p.price)}{p.fulfilment_type === "service" ? " · bookable" : ""}</span>
            </span>
            <label className="underline">{p.image_url ? "Change photo" : "Add photo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                onChange={e => { const f = e.target.files?.[0]; if (f) void call(`/products/${p.id}/image`, upload(f)); }} />
            </label>
          </li>)}
        </ul>}
        {data.storefront.suggestions.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-slate-500">
          {data.storefront.suggestions.map(s => <li key={s}>{s}</li>)}
        </ul>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Hand over</h2>
        <p className="mt-1 text-sm text-slate-600">
          Sends the owner their link on WhatsApp if they messaged SuoOps in the last 24 hours, otherwise by email.
        </p>
        <button className={`${button} mt-2`} disabled={!data.storefront.link_active} onClick={() => {
          void call("/handover", { method: "POST" }).then(r => r && setNotice(`Link sent by ${r.sent_via === "whatsapp" ? "WhatsApp" : "email"}.`));
        }}>Send link to owner</button>
        {!data.storefront.link_active && <p className="mt-1 text-xs text-slate-500">Turn the page on first.</p>}
      </section>
    </fieldset>

    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold text-slate-900">Activity</h2>
      {data.log.length === 0 ? <p className="mt-1 text-sm text-slate-500">Nothing yet.</p> : <ul className="mt-2 space-y-1 text-sm">
        {data.log.map((e, i) => <li key={i}>
          <span className="text-slate-500">{when(e.created_at)}</span> · {ACTIONS[e.action] ?? e.action} · {e.admin_email}
          {typeof e.detail.note === "string" && <span className="text-slate-500"> · “{e.detail.note}”</span>}
          {typeof e.detail.channel === "string" && <span className="text-slate-500"> · {e.detail.channel}</span>}
        </li>)}
      </ul>}
    </section>
  </div>;
}
