"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Search, Store, X } from "lucide-react";
import { badgeLabel, MerchantBadge } from "@/components/merchant-badge";

import { directoryPage, fetchStoreDirectory, type DirectoryStore, type StoreDirectoryResult } from "./store-directory-api";

const QUICK_SEARCHES = [
  { label: "All shops", term: "" },
  { label: "Fabrics", term: "fabric" },
  { label: "Electronics", term: "electronics" },
  { label: "Beauty", term: "beauty" },
  { label: "Food & drinks", term: "food" },
  { label: "Services", term: "service" },
];
const LOAD_ERROR = "We couldn't load the shops. Please try again.";

export function StoreDirectory({
  apiBaseUrl,
  initialData,
  initialQuery = "",
  initialPage = 1,
}: {
  apiBaseUrl: string;
  initialData: StoreDirectoryResult | null;
  initialQuery?: string;
  initialPage?: number;
}) {
  const [filters, setFilters] = useState({ query: initialQuery, page: initialPage });
  const initialFilters = useRef(filters);
  const [data, setData] = useState(initialData);
  const [error, setError] = useState<string | null>(initialData ? null : LOAD_ERROR);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);

  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search);
      setFilters({ query: params.get("q") ?? "", page: directoryPage(params.get("page")) });
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(() => {
    // Only hydrate once. Returning to the same URL needs fresh merchant eligibility.
    if (filters === initialFilters.current && retry === 0) {
      setData(initialData);
      setError(initialData ? null : LOAD_ERROR);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      fetchStoreDirectory(apiBaseUrl, filters.query, filters.page, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setData(result);
          if (focusResults.current) {
            resultsHeading.current?.focus();
            focusResults.current = false;
          }
        })
        .catch((loadError: unknown) => {
          if (controller.signal.aborted) return;
          console.error("Shop directory request failed", loadError);
          setError(LOAD_ERROR);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [apiBaseUrl, filters, initialData, retry]);

  const navigate = (query: string, page = 1, push = false) => {
    const url = new URL(window.location.href);
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    if (page > 1) url.searchParams.set("page", String(page));
    else url.searchParams.delete("page");
    const target = `${url.pathname}${url.search}${url.hash}`;
    if (push) window.history.pushState(null, "", target);
    else window.history.replaceState(null, "", target);
    setFilters({ query, page });
  };

  const query = filters.query.trim();
  const total = data?.total ?? 0;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const outsideRange = filters.page > pages;

  return (
    <div className="mt-6">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setRetry((value) => value + 1);
        }}
      >
        <label htmlFor="shop-search" className="text-sm font-semibold text-brand-evergreen">
          Search shops, products or locations
        </label>
        <div className="mt-2 flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-teal" aria-hidden />
            <input
              id="shop-search"
              type="search"
              value={filters.query}
              onChange={(event) => navigate(event.target.value)}
              placeholder="Try fabrics, phones or Lagos"
              className="min-h-12 w-full rounded-xl border border-brand-teal/30 bg-white py-3 pl-10 pr-11 text-base text-brand-charcoal outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => navigate("")}
                className="absolute inset-y-0 right-0 inline-flex min-w-11 items-center justify-center rounded-r-xl text-brand-charcoal/70 hover:bg-brand-mint"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
          <button type="submit" className="min-h-12 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-teal">
            Search
          </button>
        </div>
      </form>

      <div className="mt-4">
        <p className="text-xs font-semibold text-brand-charcoal/70">Quick searches</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-2 sm:flex-wrap" role="group" aria-label="Quick searches">
          {QUICK_SEARCHES.map(({ label, term }) => (
            <button
              key={label}
              type="button"
              aria-pressed={query.toLowerCase() === term}
              onClick={() => navigate(term)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition-colors ${
                query.toLowerCase() === term
                  ? "border-brand-evergreen bg-brand-evergreen text-white"
                  : "border-brand-teal/20 bg-white text-brand-charcoal hover:border-brand-teal hover:bg-brand-mint"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="mt-8 scroll-mt-32" aria-labelledby="shop-results-heading" aria-busy={loading}>
        <div aria-live="polite" aria-atomic="true">
          <h2 id="shop-results-heading" ref={resultsHeading} tabIndex={-1} className="text-xl font-bold text-brand-evergreen outline-none focus-visible:ring-2 focus-visible:ring-brand-teal">
            {loading ? "Finding shops…" : error ? "Shops" : `${total} ${total === 1 ? "shop" : "shops"} ${query ? "found" : "to explore"}`}
          </h2>
          {!loading && !error && query && <p className="mt-1 break-words text-sm text-brand-charcoal/75">Results for &ldquo;{query}&rdquo;</p>}
        </div>

        {loading ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2" aria-label="Loading shops">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-56 rounded-2xl border border-brand-teal/10 bg-white motion-safe:animate-pulse" />)}
          </div>
        ) : error ? (
          <div role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-white p-6">
            <p className="font-semibold text-brand-charcoal">{error}</p>
            <p className="mt-2 text-sm text-brand-charcoal/75">Your search is still here. Check your connection or try again.</p>
            <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 min-h-11 rounded-lg bg-brand-evergreen px-4 font-semibold text-white hover:bg-brand-teal">Try again</button>
          </div>
        ) : data?.stores.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-brand-teal/15 bg-white px-6 py-10 text-center">
            <Store className="mx-auto h-8 w-8 text-brand-teal" aria-hidden />
            <h3 className="mt-4 text-lg font-bold text-brand-evergreen">{outsideRange ? "This page has no shops" : query ? "No shops found" : "More shops are on the way"}</h3>
            <p className="mt-2 text-sm text-brand-charcoal/75">{outsideRange ? "Go back to the first page to see the current results." : query ? "Try a different product, shop name or location." : "There are no shops to show here yet. Please check back soon."}</p>
            {(query || outsideRange) && <button type="button" onClick={() => navigate(outsideRange ? filters.query : "")} className="mt-4 min-h-11 rounded-lg border border-brand-teal/30 px-4 font-semibold text-brand-teal hover:bg-brand-mint">{outsideRange ? "Back to first page" : "Browse all shops"}</button>}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {data?.stores.map((store) => <ShopCard key={store.slug} store={store} />)}
          </div>
        )}

        {!loading && !error && data && !outsideRange && pages > 1 && (
          <nav aria-label="Shop result pages" className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => {
                focusResults.current = true;
                navigate(filters.query, filters.page - 1, true);
              }}
              className="min-h-11 rounded-lg border border-brand-teal/30 bg-white px-4 text-sm font-semibold text-brand-evergreen disabled:cursor-not-allowed disabled:opacity-40"
            >Previous</button>
            <span className="text-sm text-brand-charcoal/80">Page {data.page} of {pages}</span>
            <button
              type="button"
              disabled={filters.page >= pages}
              onClick={() => {
                focusResults.current = true;
                navigate(filters.query, filters.page + 1, true);
              }}
              className="min-h-11 rounded-lg border border-brand-teal/30 bg-white px-4 text-sm font-semibold text-brand-evergreen disabled:cursor-not-allowed disabled:opacity-40"
            >Next</button>
          </nav>
        )}
      </section>
    </div>
  );
}

function ShopCard({ store }: { store: DirectoryStore }) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const name = store.business_name?.trim() || "Shop";
  const badge = badgeLabel(store.merchant_tier, store.merchant_verified);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <Link
      href={`/store/${encodeURIComponent(store.slug)}`}
      aria-label={`Visit ${name}${badge ? `, ${badge}` : ""}`}
      className="group flex min-w-0 flex-col rounded-2xl border border-brand-teal/15 bg-white p-5 shadow-sm transition-colors hover:border-brand-teal/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-teal sm:p-6"
    >
      <div className="flex items-start gap-4">
        {store.logo_url && failedLogo !== store.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={store.logo_url} alt="" width={56} height={56} loading="lazy" decoding="async" onError={() => setFailedLogo(store.logo_url)} className="h-14 w-14 shrink-0 rounded-xl border border-brand-teal/10 bg-brand-mint object-contain" />
        ) : (
          <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-mint text-lg font-bold text-brand-evergreen">{initials}</span>
        )}
        <div className="min-w-0">
          <h3 className="break-words text-lg font-bold leading-snug text-brand-evergreen">{name}</h3>
          <MerchantBadge tier={store.merchant_tier} legacyBusiness={store.merchant_verified} />
          {store.location && <p className="mt-2 flex items-start gap-1 text-sm text-brand-charcoal/75"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" aria-hidden /><span className="break-words">{store.location}</span></p>}
        </div>
      </div>
      {store.description && <p className="mt-4 line-clamp-3 break-words text-sm leading-relaxed text-brand-charcoal/80">{store.description}</p>}
      {!!store.matched_products?.length && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-brand-charcoal/70">Matching products</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {[...new Set(store.matched_products)].slice(0, 3).map((product) => <li key={product} className="max-w-full break-words rounded-lg bg-brand-mint px-2 py-1 text-xs text-brand-evergreen">{product}</li>)}
          </ul>
        </div>
      )}
      <span className="mt-auto flex items-center justify-between gap-2 pt-5 text-sm font-semibold text-brand-teal">Visit shop <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></span>
    </Link>
  );
}
