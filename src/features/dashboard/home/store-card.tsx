"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, MessageCircle, Store } from "lucide-react";

import { apiClient } from "@/api/client";
import type { components } from "@/api/types.generated";
import { copyText } from "@/lib/download";

import { markStoreLinkShared } from "../store-link-shared";
import { usePendingRequests, useStoreStatus, useStoreWeek } from "./use-home-data";

const card = "rounded-2xl border border-brand-border bg-white p-4";

type CurrentUser = components["schemas"]["UserOut"];

export function StoreCard() {
  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<CurrentUser>("/users/me")).data,
    staleTime: 5 * 60 * 1000,
  });
  const storeName = user?.business_name || user?.name || "My store";
  const store = useStoreStatus(true);
  const live = Boolean(store.data?.enabled && store.data.link);
  const week = useStoreWeek(live);
  const requests = usePendingRequests();
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");

  if (store.isLoading) return <div aria-hidden className="h-36 animate-pulse rounded-2xl bg-brand-background" />;
  if (store.isError || !store.data) return (
    <section aria-label="Your store" className={card}>
      <p role="alert" className="text-sm text-amber-900">
        Could not check your store link.
        <button type="button" onClick={() => void store.refetch()} className="min-h-11 px-2 font-semibold underline">Retry store</button>
      </p>
    </section>
  );

  if (!live) return (
    <section aria-label="Your store" className={`${card} border-dashed border-brand-jade/50 bg-emerald-50/50`}>
      <div className="flex items-start gap-3">
        <Store aria-hidden className="mt-0.5 h-6 w-6 shrink-0 text-brand-jadeText" />
        <div className="min-w-0">
          <h2 className="font-bold text-brand-text">Get your store link</h2>
          <p className="mt-1 text-sm text-brand-textMuted">
            One link for orders and bookings. Customers pick what they want, and you get a free draft invoice to send.
          </p>
        </div>
      </div>
      <Link href="/dashboard/storefront"
        className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white sm:w-auto">
        Set up your store
      </Link>
    </section>
  );

  const link = store.data.link as string;
  const display = link.replace(/^https?:\/\//, "");
  const pending = requests.data?.total ?? 0;
  const paused = store.data.link_active === false;
  async function copy() {
    const ok = await copyText(link);
    setCopied(ok ? "ok" : "fail");
    if (ok) markStoreLinkShared("copy");
  }

  return (
    <section aria-labelledby="store-card-title" className={card}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="store-card-title" className="font-bold text-brand-text">Your store</h2>
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${paused ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${paused ? "bg-amber-500" : "bg-emerald-600"}`} />
          {paused ? "Link paused" : "Live"}
        </span>
      </div>
      <p className="mt-2 truncate text-sm font-medium text-brand-jadeText" title={link}>{display}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void copy()}
          className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-brand-border px-2 text-sm font-semibold text-brand-text">
          <Copy aria-hidden className="h-4 w-4" />
          {copied === "ok" ? "Copied" : "Copy link"}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${storeName} ${link}`)}`} target="_blank" rel="noopener noreferrer"
          aria-label="Share on WhatsApp" onClick={() => markStoreLinkShared("whatsapp")}
          className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-700 px-2 text-sm font-semibold text-white">
          <MessageCircle aria-hidden className="h-4 w-4 shrink-0" />
          <span className="sm:hidden">Share</span>
          <span className="hidden sm:inline">Share on WhatsApp</span>
        </a>
      </div>
      {copied === "fail" && <p role="status" className="mt-1 break-all text-xs">Copy this link: {link}</p>}
      {copied === "ok" && <span role="status" className="sr-only">Store link copied</span>}
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-textMuted">
        {week.data && <div className="flex gap-1"><dt>Orders this week</dt><dd className="font-semibold text-brand-text">{week.data.orders}</dd></div>}
        {requests.data && <div className="flex gap-1"><dt>Waiting for invoice</dt><dd className="font-semibold text-brand-text">{pending}</dd></div>}
      </dl>
      <Link href="/dashboard/storefront" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-brand-jadeText underline">
        Manage your store
      </Link>
    </section>
  );
}
