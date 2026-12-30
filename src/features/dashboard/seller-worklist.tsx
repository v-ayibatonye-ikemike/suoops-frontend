"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight } from "lucide-react";

import { issueDraftInvoice, requestKey, type StorefrontRequest } from "@/api/storefront-requests";
import { useInventorySummary } from "@/features/inventory/use-inventory";

import { ORDERS_HREF } from "./home/niche-shortcut";
import {
  useApprovedQuotes, useBoard, useCashPosition, useHomeTools, useOnlinePayments, usePendingRequests, useReadyJobs,
  useRecentInvoices, useSettlement, useStaysToday,
} from "./home/use-home-data";

const naira = (value: number) => `₦${Math.round(value).toLocaleString("en-NG")}`;
const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;
const REQUESTS_SHOWN = 3;

export interface WorkItem {
  key: string;
  title: string;
  detail?: string;
  href: string;
  cta: string;
  urgent?: boolean;
}

function issueError(error: unknown) {
  const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
  return typeof detail === "string" ? detail : "The invoice wasn't sent. Check your wallet balance and try again.";
}

function RequestRow({ request, canSend }: { request: StorefrontRequest; canSend: boolean }) {
  const client = useQueryClient();
  const draft = request.draft_invoice;
  const issue = useMutation({
    mutationFn: () => issueDraftInvoice(request.id, draft!.fee_kobo),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: requestKey });
      void client.invalidateQueries({ queryKey: ["invoices"] });
      void client.invalidateQueries({ queryKey: ["cash-position"] });
    },
  });
  const booking = Boolean(request.duration_minutes);
  const when = request.needed_by ? new Date(request.needed_by).toLocaleString("en-NG", {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
  }) : null;
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-brand-text">{request.customer_name}</p>
          <p className="text-xs text-brand-textMuted">
            {booking ? "Booking" : "Order"} · {naira(Number(draft?.amount ?? request.amount))}{when ? ` · ${when}` : ""}
          </p>
        </div>
        {issue.isSuccess ? (
          <span role="status" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-emerald-700">
            <CheckCircle2 aria-hidden className="h-4 w-4" /> Sent
          </span>
        ) : canSend && draft ? (
          <button type="button" disabled={issue.isPending} onClick={() => issue.mutate()}
            className="min-h-11 shrink-0 whitespace-nowrap rounded-xl bg-brand-evergreen px-3 text-sm font-semibold text-white disabled:opacity-60">
            {issue.isPending ? "Sending…" : "Send invoice"}
          </button>
        ) : (
          <Link href={ORDERS_HREF} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl border border-brand-border px-3 text-sm font-semibold text-brand-jadeText">
            Review
          </Link>
        )}
      </div>
      {canSend && draft && !issue.isSuccess && (
        <p className="mt-1 text-xs text-brand-textMuted">Draft is free. {naira(draft.fee_kobo / 100)} SuoOps fee when you send it.</p>
      )}
      {issue.isError && <p role="alert" className="mt-1 text-xs text-red-700">{issueError(issue.error)}</p>}
    </li>
  );
}

/**
 * "Needs you now": the few things that move money today, drawn from the tools
 * this business uses. Collapses to one calm line when nothing is waiting.
 */
export function SellerWorklist({ manageShop = true }: { manageShop?: boolean }) {
  const { usage, tools } = useHomeTools();
  const requests = usePendingRequests();
  const pendingTotal = requests.data?.total ?? 0;
  const payments = useOnlinePayments(pendingTotal > 0);
  const cash = useCashPosition();
  const invoices = useRecentInvoices();
  const stock = useInventorySummary();
  const quotes = useApprovedQuotes(Boolean(tools?.quotes));
  const jobs = useReadyJobs(Boolean(tools?.job_cards));
  const stays = useStaysToday(Boolean(tools?.stays));
  const board = useBoard(Boolean(tools?.board));
  const settlement = useSettlement(Boolean(tools?.deliveries));
  const [showAll, setShowAll] = useState(false);

  const manual = payments.data?.enabled === false;
  const bankMissing = manageShop && usage.data?.bank_details_set === false;
  const canSend = (request: StorefrontRequest) => !bankMissing && (request.source === "seller" || manual);

  const items: WorkItem[] = [];
  const awaiting = invoices.data?.status_counts?.awaiting_confirmation ?? 0;
  if (awaiting > 0) items.push({
    key: "confirm", urgent: true, title: `${plural(awaiting, "payment")} to confirm`,
    detail: "Customers say they paid. Check your bank, then mark paid.",
    href: "/dashboard/invoices?status=awaiting_confirmation", cta: "Confirm",
  });
  if (cash.data && cash.data.overdue_count > 0) items.push({
    key: "overdue", urgent: true, title: `${plural(cash.data.overdue_count, "overdue invoice")} · ${naira(cash.data.total_overdue)}`,
    detail: "Send a polite reminder.", href: "/dashboard/collections", cta: "Follow up",
  });
  const boardNeedsInvoice = board.data?.items.filter((item) => item.invoice_needed === "order").length ?? 0;
  if (boardNeedsInvoice > 0) items.push({
    key: "board-invoice", urgent: true, title: `${plural(boardNeedsInvoice, "order")} without an invoice`,
    detail: "Invoice before you start so you get paid.", href: "/dashboard/board", cta: "Invoice",
  });
  const approved = quotes.data?.total ?? 0;
  if (approved > 0) items.push({
    key: "quotes", title: `${plural(approved, "approved quote")} to invoice`,
    detail: "The customer said yes. Turn it into an invoice.", href: "/dashboard/quotes?status=approved", cta: "Invoice",
  });
  const ready = jobs.data?.counts.ready ?? 0;
  if (ready > 0) items.push({
    key: "jobs-ready", title: `${plural(ready, "job")} ready for collection`,
    detail: "Collect payment when the customer picks up.", href: "/dashboard/jobs?status=ready", cta: "View",
  });
  const unpaidArrivals = stays.data?.arrivals.filter((stay) =>
    (stay.payment_status === "unpaid" || stay.payment_status === "not_invoiced")
    && stay.state !== "cancelled" && stay.state !== "expired").length ?? 0;
  if (unpaidArrivals > 0) items.push({
    key: "stays-unpaid", urgent: true, title: `${plural(unpaidArrivals, "guest")} arriving today not paid`,
    detail: "Send or follow up the invoice before check-in.",
    href: usage.data?.business_niche === "hotel" ? "/dashboard/stays/front-desk" : "/dashboard/stays", cta: "Open",
  });
  const toHandOver = Number(settlement.data?.totals.to_hand_over ?? 0);
  if (toHandOver > 0) items.push({
    key: "cod", title: `${naira(toHandOver)} cash on delivery to settle`,
    detail: "Riders still holding cash for today.", href: "/dashboard/deliveries/settlement", cta: "Settle",
  });
  const out = stock.data?.out_of_stock_count ?? 0;
  const low = stock.data?.low_stock_count ?? 0;
  if (out > 0 || low > 0) items.push({
    key: "stock", title: out > 0 ? `${plural(out, "item")} out of stock` : `${plural(low, "item")} running low`,
    detail: out > 0 ? "Review before taking another order." : "Plan your next restock.",
    href: `/dashboard/inventory?stock=${out > 0 ? "out" : "low"}`, cta: "Review",
  });

  const sources = [requests, cash, invoices, stock, quotes, jobs, stays, board, settlement];
  const loading = usage.isLoading || sources.some((query) => query.isLoading);
  const failed = sources.filter((query) => query.isError);
  const pending = requests.data?.items ?? [];
  const shown = showAll ? pending : pending.slice(0, REQUESTS_SHOWN);
  const count = pendingTotal + items.length;

  if (loading && count === 0) return (
    <section aria-label="Needs you now" aria-busy="true" className="space-y-2 rounded-2xl border border-brand-border bg-white p-4">
      <div className="h-5 w-32 animate-pulse rounded bg-brand-background" />
      <div className="h-12 animate-pulse rounded-lg bg-brand-background" />
      <div className="h-12 animate-pulse rounded-lg bg-brand-background" />
    </section>
  );

  const retry = failed.length > 0 && (
    <p role="alert" className="text-sm text-amber-900">
      Some checks didn&apos;t load, so this list may be incomplete.
      <button type="button" onClick={() => failed.forEach((query) => void query.refetch())} className="min-h-11 px-2 font-semibold underline">
        Retry checks
      </button>
    </p>
  );

  if (count === 0) return (
    <section aria-label="Needs you now">
      {retry || (
        <p className="flex min-h-11 items-center gap-2 rounded-2xl bg-emerald-50 px-4 text-sm font-medium text-emerald-900">
          <CheckCircle2 aria-hidden className="h-5 w-5 shrink-0" />
          You&apos;re all caught up. New orders and payments will show here.
        </p>
      )}
    </section>
  );

  return (
    <section aria-labelledby="needs-you-title" className="rounded-2xl border border-brand-border bg-white p-4">
      <h2 id="needs-you-title" className="flex items-center gap-2 text-lg font-bold text-brand-text">
        Needs you now
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{count}</span>
      </h2>
      {pendingTotal > 0 && (
        <div className="mt-2">
          <h3 className="text-sm font-semibold text-brand-text">
            {plural(pendingTotal, "store request")} with a draft invoice ready
          </h3>
          {bankMissing && <p className="text-xs text-amber-900">Add your bank details on the orders page before you send.</p>}
          {payments.data?.enabled && <p className="text-xs text-brand-textMuted">Online checkout is on: buyers can pay online, or review requests to invoice.</p>}
          <ul className="divide-y divide-brand-border">
            {shown.map((request) => <RequestRow key={request.id} request={request} canSend={canSend(request)} />)}
          </ul>
          {pending.length > REQUESTS_SHOWN && !showAll ? (
            <button type="button" onClick={() => setShowAll(true)} className="min-h-11 text-sm font-semibold text-brand-jadeText underline">
              Show {pending.length - REQUESTS_SHOWN} more
            </button>
          ) : pendingTotal > pending.length && (
            <Link href={ORDERS_HREF} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-jadeText underline">
              See all {pendingTotal} requests
            </Link>
          )}
        </div>
      )}
      {items.length > 0 && (
        <ul className={`divide-y divide-brand-border ${pendingTotal > 0 ? "mt-2 border-t border-brand-border" : "mt-1"}`}>
          {items.map((item) => (
            <li key={item.key}>
              <Link href={item.href} className="flex min-h-14 items-center gap-3 py-2.5">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${item.urgent ? "bg-red-500" : "bg-amber-400"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-brand-text">{item.title}</span>
                  {item.detail && <span className="block text-xs text-brand-textMuted">{item.detail}</span>}
                </span>
                <span className="inline-flex shrink-0 items-center whitespace-nowrap text-sm font-semibold text-brand-jadeText">
                  {item.cta}<ChevronRight aria-hidden className="h-4 w-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {retry}
    </section>
  );
}
