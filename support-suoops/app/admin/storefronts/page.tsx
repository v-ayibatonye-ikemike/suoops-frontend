"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Search } from "lucide-react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const views = [
  ["", "All stores", "total"],
  ["live", "Live in search", "live"],
  ["hidden", "Not in search", "hidden"],
  ["live_unverified", "Live without badge", "live_unverified"],
] as const;
const flags: Record<string, string> = {
  low_quality: "Quality below 40", no_products: "No products", no_logo: "No logo",
  no_online_payments: "No online payments", no_sales: "No sales", low_rating: "Low rating",
  thin_profile: "Thin profile", flagged_owner: "Flagged owner",
};
const control = "min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-emerald-700";
type Status = "active" | "delisted" | "suspended";
interface Store {
  id: number;
  name: string;
  business_name: string | null;
  slug: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  store_status: Status;
  store_status_reason: string | null;
  quality_score: number;
  risk_flags: string[];
  not_live_reasons: string[];
  verification_reasons: string[];
  merchant_tier: "basic" | "identity" | "business";
  products_active: number;
  products_total: number;
  views: number;
  sales_count: number;
  gmv: number;
  reviews_count: number;
  reviews_avg: number | null;
  has_logo: boolean;
  online_payments_enabled: boolean;
}
interface Listing {
  storefronts: Store[];
  total: number;
  page_size: number;
  counts: Record<string, number>;
}

export default function StorefrontsPage() {
  const { authFetch } = useAdminAuth();
  const [data, setData] = useState<Listing | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [page, setPage] = useState(1);
  const [criteria, setCriteria] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("name:asc");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      setData(null);
      setError("");
      const [sort_by, sort_order] = sort.split(":");
      const params = new URLSearchParams({ page: String(page), page_size: "25", status_filter: status, sort_by, sort_order });
      if (criteria) params.set("criteria", criteria);
      if (search) params.set("search", search);
      try {
        const response = await authFetch(`${API}/admin/storefronts?${params}`, { signal });
        if (!response.ok) throw new Error(`Unable to load stores (${response.status}).`);
        const result: Listing = await response.json();
        if (signal.aborted) return;
        if (result.counts.live_unverified == null) throw new Error("Search visibility checks are unavailable.");
        if (page > 1 && !result.storefronts.length) setPage(1);
        else setData(result);
      } catch (err) {
        if (!signal.aborted) setError(err instanceof Error ? err.message : "Unable to load stores.");
      }
    }
    void load();
    return () => controller.abort();
  }, [authFetch, criteria, page, revision, search, sort, status]);

  async function moderate(store: Store, next: Status) {
    const name = store.business_name || store.name;
    const reason = next === "active" ? null : window.prompt(`Mark ${name} as ${next}? Enter an internal reason.`);
    if (next !== "active" && reason === null) return;
    if (next === "active" && !window.confirm(`Reinstate ${name}? Search requirements still apply.`)) return;
    setBusy(true);
    setActionError("");
    try {
      const response = await authFetch(`${API}/admin/storefronts/${store.id}/status`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, reason }),
      });
      if (!response.ok) throw new Error(`Could not update ${name} (${response.status}).`);
      setRevision(value => value + 1);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Could not update ${name}.`);
    } finally {
      setBusy(false);
    }
  }

  const pages = data ? Math.ceil(data.total / data.page_size) : 0;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Storefronts</h1>
          <p className="mt-1 text-sm text-slate-600">An active store can still be missing from public search.</p>
        </div>
        <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/merchant-verifications">
          Review merchant submissions →
        </Link>
      </header>
      <div role="group" aria-label="Search visibility" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {views.map(([value, label, key]) => (
          <button key={key} aria-pressed={value === criteria} onClick={() => { setCriteria(value); setPage(1); }}
            className={`rounded-xl border p-4 text-left ${value === criteria ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700" : "border-slate-200 bg-white hover:border-slate-400"}`}>
            <span className="block text-sm font-medium text-slate-700">{label}</span>
            <span className="mt-1 block text-2xl font-semibold tabular-nums text-slate-900">{data?.counts[key] ?? "—"}</span>
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600">
        Verified Seller confirms identity and payout ownership. Verified Business also confirms business registration and representation. Neither badge is required for search.
      </p>
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); setPage(1); }}>
        <div className="flex w-full min-w-0 flex-auto gap-2 xl:w-auto">
          <input aria-label="Search stores" maxLength={100} type="search" value={input} placeholder="Business, owner or slug"
            onChange={e => setInput(e.target.value)} className={`${control} flex-1`} />
          <button aria-label="Run search" className="rounded-lg bg-emerald-700 px-4 text-white hover:bg-emerald-800"><Search size={18} /></button>
        </div>
        <select aria-label="Moderation status" className={`${control} grow`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="delisted">Delisted</option>
        </select>
        <select aria-label="Visibility or quality" className={`${control} grow`} value={criteria} onChange={e => { setCriteria(e.target.value); setPage(1); }}>
          {views.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          <optgroup label="Quality & risk">{Object.entries(flags).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</optgroup>
        </select>
        <select aria-label="Sort stores" className={`${control} grow`} value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
          <option value="name:asc">Name A–Z</option>
          <option value="created_at:desc">Newest first</option>
          <option value="quality_score:asc">Lowest quality</option>
          <option value="quality_score:desc">Highest quality</option>
          <option value="gmv:desc">Highest GMV</option>
          <option value="sales_count:desc">Most sales</option>
          <option value="views:desc">Most views</option>
          <option value="products_active:desc">Most active products</option>
          <option value="reviews_count:desc">Most reviews</option>
        </select>
        {(criteria || status !== "all" || search || input) && (
          <button type="button" className="px-2 text-sm font-medium text-emerald-800" onClick={() => {
            setStatus("all"); setCriteria(""); setInput(""); setSearch(""); setPage(1);
          }}>Clear filters</button>
        )}
      </form>
      {error && <p role="alert" className="text-red-800">{error} <button className="underline" onClick={() => setRevision(v => v + 1)}>Retry</button></p>}
      {actionError && <p role="alert" className="text-red-800">{actionError}</p>}
      {!error && !data && <p role="status">Checking search visibility…</p>}
      {data && (
        <section className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm text-slate-700">
          <div className="rounded-t-xl bg-slate-100 px-5 py-3" role="status">
            {data.total ? `${data.total} ${data.total === 1 ? "store" : "stores"}` : "No matching stores"}
            {search && <> matching “{search}”</>}
            {data.counts.truncated === 1 && " · Results capped. Narrow your search."}
          </div>
          {data.storefronts.map(store => (
            <article key={store.id} className="p-5 [overflow-wrap:anywhere]">
              <div className="grid gap-3 md:grid-cols-[2fr_3fr] md:gap-6">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{store.business_name || store.name}</h2>
                  {store.slug && <a className="inline-flex items-center gap-1 text-emerald-800 hover:underline" target="_blank" rel="noreferrer" href={`https://suoops.com/store/${encodeURIComponent(store.slug)}`}>/{store.slug} <ExternalLink size={13} /></a>}
                  <p className="mt-1 capitalize">Status: {store.store_status}</p>
                  {store.store_status_reason && <p className="text-amber-900">{store.store_status_reason}</p>}
                </div>
                <div>
                  {store.not_live_reasons.length ? (
                    <>
                      <strong className="font-semibold text-amber-800">Not in search</strong>
                      <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-amber-600">
                        {store.not_live_reasons.map(reason => <li key={reason}>{reason}</li>)}
                      </ul>
                    </>
                  ) : <strong className="font-semibold text-emerald-800">Live in search</strong>}
                  <div className="mt-2">
                    {store.merchant_tier === "identity"
                      ? <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-900">Verified Seller</span>
                      : store.merchant_tier === "business"
                        ? <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-900">Verified Business</span>
                        : <span className="text-slate-600">No badge: {store.verification_reasons.join(" · ")}</span>}
                  </div>
                </div>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer py-1 font-medium text-slate-700">Owner, performance &amp; moderation</summary>
                <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-4">
                  <p>{[store.name, store.owner_email, store.owner_phone].filter(Boolean).join(" · ")}</p>
                  <p>{store.products_active}/{store.products_total} active products · {store.views} views · {store.sales_count} sales · ₦{store.gmv.toLocaleString()} GMV · {store.reviews_count ? `${store.reviews_avg}/5 (${store.reviews_count} reviews)` : "No reviews"}</p>
                  <p>Logo: {store.has_logo ? "Yes" : "No"} · Online payments: {store.online_payments_enabled ? "On" : "Off"} · Quality: {store.quality_score}/100</p>
                  {store.risk_flags.length > 0 && <p>Risk indicators: {store.risk_flags.map(f => flags[f] || f).join(", ")}</p>}
                  <div className="flex flex-wrap gap-2">
                    {store.store_status === "active" ? <>
                      <button disabled={busy} className={`${control} text-amber-800`} onClick={() => moderate(store, "suspended")}>Suspend</button>
                      <button disabled={busy} className={`${control} text-red-800`} onClick={() => moderate(store, "delisted")}>Delist</button>
                    </> : <button disabled={busy} className={control} onClick={() => moderate(store, "active")}>Reinstate</button>}
                  </div>
                </div>
              </details>
            </article>
          ))}
        </section>
      )}
      {pages > 1 && <nav aria-label="Store pages" className="flex items-center justify-between text-sm">
        <button disabled={page === 1} className={`${control} disabled:opacity-40`} onClick={() => setPage(page - 1)}>Previous</button>
        Page {page} of {pages}
        <button disabled={page >= pages} className={`${control} disabled:opacity-40`} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </div>
  );
}
