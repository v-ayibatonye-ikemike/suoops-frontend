"use client";
import { FeaturePreview } from "@/components/feature-preview";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchInvoices } from "@/features/invoices/use-invoices";
import { ActiveOrders, OrderSchedule } from "@/features/storefront/active-orders";
import { LogOrder } from "@/features/storefront/log-order";
import { RequestInbox } from "@/features/storefront/request-inbox";
import { TopCustomers } from "@/features/storefront/top-customers";
import { StaysLink } from "@/features/stays/stays-link";

export default function StoreOrders() {
  const history = useInfiniteQuery({
    queryKey: ["invoices", "storefront-history"],
    initialPageParam: 0,
    // Backends without the channel filter ignore it, so keep the client-side filter below.
    queryFn: ({ pageParam }) => fetchInvoices(pageParam, 50, { channel: "storefront" }),
    getNextPageParam: page => page.has_more ? page.skip + page.limit : undefined,
    retry: false,
  });
  const orders = new Map(history.data?.pages.flatMap(page => page.items)
    .filter(invoice => invoice.channel === "storefront")
    .map(invoice => [invoice.invoice_id, invoice]));
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront">← My Storefront</Link>
    <h1 className="text-2xl font-bold">Customer orders</h1>
    <StaysLink />
    <LogOrder />
    <RequestInbox />
    <OrderSchedule />
    <ActiveOrders />
    <TopCustomers />
    <h2 className="text-lg font-bold">Online orders</h2>
    <FeaturePreview feature="Storefront and delivery" />
    <p className="text-sm">Open an order to manage delivery and buyer messages.</p>
    <div className="divide-y rounded-2xl bg-white">
      {Array.from(orders.values(), order => (
        <Link key={order.invoice_id} href={`/dashboard/invoices/${encodeURIComponent(order.invoice_id)}`}
          className="flex flex-wrap justify-between gap-3 break-all p-4 hover:bg-emerald-50">
          <span className="font-semibold">{order.invoice_id}</span>
          <span>{order.currency} {order.amount} · {order.status}</span>
        </Link>
      ))}
    </div>
    {history.isFetching && <p role="status">Checking order history…</p>}
    {history.isError ? <div role="alert">Unable to load order history. <button type="button" className="min-h-11 underline"
      onClick={() => history.isFetchNextPageError ? void history.fetchNextPage() : void history.refetch()}>Retry</button></div>
      : history.hasNextPage ? <button className="min-h-12 rounded-xl bg-brand-evergreen px-4 text-white"
        disabled={history.isFetching} onClick={() => void history.fetchNextPage()}>Check older invoices for orders</button>
      : history.isSuccess && !orders.size && <p>No storefront orders yet.</p>}
  </main>;
}
