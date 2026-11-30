"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import type {
  DetailResult,
  ProductPrice,
  SearchResult,
  SourcingChannel,
  SourcingProduct,
  SourcingStatus,
} from "@/features/sourcing/types";

function priceLabel(price: ProductPrice): string {
  const amount = price.promotion_amount ?? price.display_amount ?? price.original_amount;
  return amount == null
    ? "Price not provided"
    : new Intl.NumberFormat("en-NG", { style: "currency", currency: "CNY" }).format(amount);
}

function productTitle(product: SourcingProduct): string {
  return product.title.translated || product.title.original;
}

export default function SourcingPage() {
  const [keyword, setKeyword] = useState("");
  const [channel, setChannel] = useState<SourcingChannel>("1688");
  const [submitted, setSubmitted] = useState<{ keyword: string; channel: SourcingChannel } | null>(null);
  const status = useQuery<SourcingStatus>({
    queryKey: ["sourcingStatus"],
    queryFn: async () => (await apiClient.get<SourcingStatus>("/sourcing/status")).data,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const search = useMutation({
    mutationFn: async (input: { keyword: string; channel: SourcingChannel; page: number }) =>
      (await apiClient.post<SearchResult>("/sourcing/products/search", { ...input, page_size: 12 })).data,
    retry: false,
  });
  const detail = useMutation({
    mutationFn: async (product: SourcingProduct) =>
      (await apiClient.post<DetailResult>("/sourcing/products/detail", {
        channel: product.channel,
        id: product.id,
      })).data,
    retry: false,
  });
  const busy = search.isPending || detail.isPending;
  const available = status.data?.available === true;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || busy || keyword.trim().length < 2) return;
    const input = { keyword: keyword.trim(), channel };
    setSubmitted(input);
    detail.reset();
    search.mutate({ ...input, page: 1 });
  }

  function changePage(page: number) {
    if (!submitted || busy || !available) return;
    detail.reset();
    search.mutate({ ...submitted, page });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-24">
      <Link href="/dashboard/inventory" className="text-sm font-semibold text-brand-jade">
        Back to inventory
      </Link>
      <header>
        <h1 className="text-2xl font-bold text-brand-evergreen">Source products</h1>
        <p className="mt-2 text-sm text-gray-600">Live discovery pilot · Search and view only</p>
      </header>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        Prices are in CNY and exclude procurement fees, shipping, duties and FX charges.
        Purchasing, payments and inventory imports are not available.
        Live searches typically use 2 trial units and details 1; the allowance is shared across marketplaces.
      </div>
      {status.isPending && <p role="status">Checking pilot access...</p>}
      {status.isError && (
        <div role="alert">
          <p>{getApiErrorMessage(status.error, "Could not check sourcing access.")}</p>
          <button type="button" onClick={() => void status.refetch()} className="font-semibold underline">
            Retry access check
          </button>
        </div>
      )}
      {status.data && !available && <p role="status">{status.data.message}</p>}

      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">
          <span className="block font-semibold">Marketplace</span>
          <select
            value={channel}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "1688" || value === "taobao" || value === "weidian") setChannel(value);
            }}
            disabled={!available || busy}
            className="rounded-lg border border-gray-300 p-2"
          >
            <option value="1688">1688</option>
            <option value="taobao">Taobao</option>
            <option value="weidian">Weidian</option>
          </select>
        </label>
        <label className="min-w-48 flex-1 space-y-1 text-sm">
          <span className="block font-semibold">Product keyword</span>
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            minLength={2}
            maxLength={100}
            required
            disabled={!available || busy}
            placeholder="For example, notebooks"
            className="w-full rounded-lg border border-gray-300 p-2"
          />
        </label>
        <button
          type="submit"
          disabled={!available || busy || keyword.trim().length < 2}
          className="rounded-lg bg-brand-jade px-5 py-2 font-semibold text-white disabled:opacity-50"
        >
          {search.isPending ? "Searching..." : "Search products"}
        </button>
      </form>

      {search.isError && <p role="alert">{getApiErrorMessage(search.error, "Product search failed. Please try again.")}</p>}
      {search.isPending && <p role="status">Searching the selected marketplace...</p>}
      {search.data && !search.isPending && !search.isError && (
        <section aria-label="Search results" className="space-y-4">
          <h2 className="font-semibold">
            {submitted?.channel}: {submitted?.keyword} · {search.data.total} results
          </h2>
          {search.data.items.length === 0 && <p>No products found. Try a different keyword or marketplace.</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {search.data.items.map((product) => (
              <article key={`${product.channel}:${product.id}`} className="space-y-3 rounded-xl border bg-white p-4">
                <h3 className="font-semibold">{productTitle(product)}</h3>
                <p>{priceLabel(product.price)}</p>
                <button
                  type="button"
                  disabled={busy || !available}
                  onClick={() => detail.mutate(product)}
                  className="font-semibold text-brand-jade underline disabled:opacity-50"
                >
                  View SKU details: {productTitle(product)}
                </button>
              </article>
            ))}
          </div>
          <nav aria-label="Search pages" className="flex items-center gap-4">
            <button type="button" disabled={busy || search.data.page <= 1} onClick={() => changePage(search.data.page - 1)}>
              Previous
            </button>
            <span>Page {search.data.page}</span>
            <button
              type="button"
              disabled={busy || search.data.items.length === 0 || search.data.page >= 20 ||
                search.data.page * search.data.page_size >= search.data.total}
              onClick={() => changePage(search.data.page + 1)}
            >
              Next
            </button>
          </nav>
        </section>
      )}
      {detail.isPending && <p role="status">Loading SKU details...</p>}
      {detail.isError && <p role="alert">{getApiErrorMessage(detail.error, "Could not load product details. Please retry.")}</p>}
      {detail.data && !detail.isPending && !detail.isError && (
        <section aria-label="Product details" className="space-y-3 rounded-xl border bg-white p-4">
          <h2 className="text-lg font-semibold">{productTitle(detail.data.product)}</h2>
          <p>{priceLabel(detail.data.product.price)}</p>
          <p className="break-all text-xs text-gray-500">Product ID: {detail.data.product.id}</p>
          {detail.data.product.variants.length === 0 ? (
            <p>No SKU variants were provided by the marketplace.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Product variants, prices and availability</caption>
                <thead>
                  <tr><th className="p-2">Variant / SKU</th><th className="p-2">CNY price</th><th className="p-2">Stock</th><th className="p-2">Minimum order</th></tr>
                </thead>
                <tbody>
                  {detail.data.product.variants.map((variant) => (
                    <tr key={variant.sku_id} className="border-t">
                      <td className="p-2">
                        <p>{variant.attributes.map((attribute) => `${attribute.name}: ${attribute.value}`).join(" / ")}</p>
                        <span className="break-all text-xs text-gray-500">{variant.sku_id}</span>
                      </td>
                      <td className="p-2">{priceLabel(variant.price)}</td>
                      <td className="p-2">{variant.stock == null ? "Not provided" : variant.stock === 0 ? "Out of stock" : variant.stock}</td>
                      <td className="p-2">{variant.min_order_quantity ?? "Not provided"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
