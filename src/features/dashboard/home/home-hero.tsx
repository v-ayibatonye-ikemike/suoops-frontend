"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Plus, Receipt, Share2, Store } from "lucide-react";

import { apiClient } from "@/api/client";
import type { components } from "@/api/types.generated";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import { WhatsAppQuickCreate } from "@/features/dashboard/whatsapp-quick-create";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { copyText } from "@/lib/download";
import { toast } from "react-hot-toast";

import { markStoreLinkShared } from "../store-link-shared";
import { nicheShortcut } from "./niche-shortcut";
import { useStoreStatus } from "./use-home-data";

type CurrentUser = components["schemas"]["UserOut"];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const tile =
  "flex min-h-16 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-1 rounded-xl border border-brand-border bg-white px-1 py-2 text-center text-xs font-semibold leading-tight text-brand-jadeText transition hover:border-brand-jade/60 hover:bg-emerald-50 disabled:opacity-60";

export function ShareStoreTile({ link, name }: { link: string; name: string }) {
  const [status, setStatus] = useState("");
  async function share() {
    setStatus("");
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: name, url: link });
        markStoreLinkShared("share");
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    const copied = await copyText(link);
    setStatus(copied ? "Store link copied" : `Copy: ${link}`);
    if (copied) {
      toast.success("Store link copied");
      markStoreLinkShared("copy");
    }
  }
  return (
    <button type="button" onClick={() => void share()} className={tile}>
      <Share2 aria-hidden className="h-5 w-5" />
      <span>Share store link</span>
      {status && <span role="status" className="sr-only">{status}</span>}
    </button>
  );
}

export function HomeHero({ canManage }: { canManage: boolean }) {
  const newInvoice = useNewInvoiceDrawer();
  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<CurrentUser>("/users/me")).data,
    staleTime: 5 * 60 * 1000,
  });
  const usage = useFeatureUsage();
  const store = useStoreStatus(canManage);
  const shortcut = nicheShortcut(usage.data);
  const firstName = (user?.name || user?.email || "there").split(/[\s@]/)[0];
  const storeName = user?.business_name || user?.name || "My store";

  return (
    <header className="mb-4">
      <p className="text-sm font-medium text-brand-muted">
        {greeting()}, {firstName}
      </p>
      <h1 className="mt-0.5 text-xl font-bold text-brand-text sm:text-2xl">Your business today</h1>
      <div role="group" aria-label="Invoice and sales actions" className="mt-3 space-y-2 sm:flex sm:items-stretch sm:gap-3 sm:space-y-0">
        <button
          type="button"
          onClick={() => newInvoice.open()}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-5 text-base font-semibold text-white shadow-sm transition hover:bg-brand-teal sm:w-auto sm:shrink-0"
        >
          <Plus aria-hidden className="h-5 w-5" />
          Create an invoice
        </button>
        <div className="flex gap-2 sm:flex-1">
          <button type="button" onClick={() => newInvoice.openQuickSale()} className={tile}>
            <Receipt aria-hidden className="h-5 w-5" />
            <span>Record a paid sale</span>
          </button>
          {canManage && (store.isLoading ? (
            <span aria-hidden className={`${tile} animate-pulse bg-brand-background`} />
          ) : store.data?.enabled && store.data.link ? (
            <ShareStoreTile link={store.data.link} name={storeName} />
          ) : store.data ? (
            <Link href="/dashboard/storefront" className={tile}>
              <Store aria-hidden className="h-5 w-5" />
              <span>Set up store link</span>
            </Link>
          ) : null)}
          {shortcut && (
            <Link href={shortcut.href} className={tile}>
              <shortcut.Icon aria-hidden className="h-5 w-5" />
              <span>{shortcut.label}</span>
            </Link>
          )}
          <WhatsAppQuickCreate>
            {({ onClick, href, target, rel }) => {
              const content = (
                <>
                  <MessageCircle aria-hidden className="h-5 w-5" />
                  <span>WhatsApp invoice</span>
                </>
              );
              return href ? (
                <a href={href} target={target} rel={rel} className={tile} aria-label="Create on WhatsApp">{content}</a>
              ) : (
                <button type="button" onClick={onClick} className={tile} aria-label="Create on WhatsApp">{content}</button>
              );
            }}
          </WhatsAppQuickCreate>
        </div>
      </div>
    </header>
  );
}
