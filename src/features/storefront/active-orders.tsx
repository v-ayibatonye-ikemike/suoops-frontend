"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import {
  activeOrdersKey, getActiveOrders, getOrderSchedule, requestLimit, sendBalanceInvoice, updateOrderProgress,
  type ActiveOrder,
} from "@/api/storefront-requests";
import { markNoShow } from "@/api/appointments";
import { ConfirmationBadge, SellerReschedule } from "@/features/appointments/seller-booking";
import { Measurements } from "./measurements";
import { RiderLinkPanel } from "./rider-link";

const LAGOS = "Africa/Lagos";
const ACTION: Record<string, string> = {
  preparing: "Start preparing", ready: "Mark ready", out_for_delivery: "Mark out for delivery", completed: "Mark completed",
};
const dueTime = (iso: string) => new Date(iso).toLocaleString("en-NG", {
  weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: LAGOS,
});
const dayLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-NG", {
  weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
});

export function OrderSchedule() {
  const schedule = useQuery({ queryKey: [...activeOrdersKey, "schedule"], queryFn: getOrderSchedule, retry: false });
  if (schedule.isError) {
    return <p role="alert" className="text-sm">Could not load your schedule. <button className="underline" onClick={() => void schedule.refetch()}>Retry</button></p>;
  }
  if (!schedule.data?.length) return null;
  return <section aria-labelledby="schedule-title" className="space-y-3 rounded-2xl border bg-white p-4 text-sm">
    <h2 id="schedule-title" className="text-lg font-bold">What to prepare</h2>
    {schedule.data.map(day => <div key={day.date} className={day.overdue ? "rounded-lg bg-rose-50 p-3" : ""}>
      <h3 className="font-semibold">{day.overdue ? `Overdue · ${dayLabel(day.date)}` : dayLabel(day.date)}
        <span className="font-normal text-slate-600"> · {day.orders} order{day.orders === 1 ? "" : "s"}</span></h3>
      <ul className="mt-1">{day.items.map(item => <li key={item.description}>{item.quantity} × {item.description}</li>)}</ul>
    </div>)}
  </section>;
}

export function ActiveOrders() {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const [offset, setOffset] = useState(0);
  const [copied, setCopied] = useState<number | null>(null);
  const orders = useQuery({
    queryKey: [...activeOrdersKey, offset], queryFn: () => getActiveOrders(offset), refetchInterval: 60_000, retry: false,
  });
  const progress = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateOrderProgress(id, status),
    onSuccess: (_data, { id, status }) => {
      if (status !== "completed") return;
      const invoiceId = orders.data?.items.find((order) => order.id === id)?.invoice_id;
      completed("order_completed", { invoiceId });
    },
    onSettled: () => client.invalidateQueries({ queryKey: activeOrdersKey }),
  });
  const balance = useMutation({
    mutationFn: sendBalanceInvoice,
    onSettled: () => client.invalidateQueries({ queryKey: activeOrdersKey }),
  });
  const noShow = useMutation({
    mutationFn: markNoShow,
    onSettled: () => client.invalidateQueries({ queryKey: activeOrdersKey }),
  });
  const total = orders.data?.total ?? 0;
  const completeQuestion = (order: ActiveOrder) => order.cod_pending
    ? `The rider hasn't confirmed collecting ₦${Number(order.cod_amount ?? 0).toLocaleString("en-NG")} cash on delivery for ${order.customer_name}'s order yet. Mark it completed anyway?`
    : `Mark ${order.customer_name}'s order as completed?`;
  const copy = async (order: ActiveOrder) => {
    if (!order.tracking_url) return;
    try {
      await navigator.clipboard.writeText(order.tracking_url);
      setCopied(order.id);
    } catch {
      setCopied(null);
    }
  };
  return <section aria-labelledby="active-orders-title" className="space-y-3 rounded-2xl border bg-white p-4 text-sm">
    <h2 id="active-orders-title" className="text-lg font-bold">Orders in progress{orders.data && ` (${total})`}</h2>
    <p className="text-slate-600">Update each order as you work on it. Buyers see every step on their tracking page.</p>
    {orders.isLoading && <p role="status">Loading orders…</p>}
    {orders.isError && <p role="alert">Could not load orders. <button className="underline" onClick={() => void orders.refetch()}>Retry</button></p>}
    {progress.isError && <p role="alert">Could not update that order. Refresh and try again.</p>}
    {balance.isError && <p role="alert">Could not send the balance invoice. Refresh and try again.</p>}
    {noShow.isError && <p role="alert">Could not mark that booking as a no-show. Refresh and try again.</p>}
    {noShow.data && <p role="status" className="rounded-lg bg-slate-50 p-3">{noShow.data.message}</p>}
    {orders.data && total === 0 && <p>No orders in progress. Invoiced storefront requests appear here.</p>}
    {orders.data?.items.map(order => <article key={order.id} className="space-y-2 break-words border-t pt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{order.customer_name} · ₦{Number(order.amount).toLocaleString("en-NG")}</h3>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{order.stage_label}</span>
      </div>
      {order.needed_by && <p className="font-medium">{order.duration_minutes ? "Booking" : "Needed by"} {dueTime(order.needed_by)}{order.duration_minutes ? ` · ${order.duration_minutes} min` : ""}</p>}
      {order.appointment && <ConfirmationBadge appointment={order.appointment} />}
      <p>
        {order.fulfilment_method === "delivery" ? `${order.pickup_address ? `Pick up: ${order.pickup_address} → ` : ""}Delivery to ${order.delivery_address ?? "address not given"}`
          : order.fulfilment_method === "pickup" ? "Pickup" : "No pickup or delivery needed"}
      </p>
      <p className="text-slate-600">{[order.customer_phone, order.customer_email].filter(Boolean).join(" · ")}</p>
      <ul>{order.lines.map((line, index) => <li key={index}>{line.quantity} × {line.description}</li>)}</ul>
      {order.notes && <p className="whitespace-pre-line text-slate-600">Note: {order.notes}</p>}
      {order.deposit_amount && <p>
        Deposit ₦{Number(order.deposit_amount).toLocaleString("en-NG")}
        {order.balance_due && ` · balance due ₦${Number(order.balance_due).toLocaleString("en-NG")}`}
      </p>}
      {order.can_send_balance && <button type="button" disabled={balance.isPending}
        onClick={() => {
          if (window.confirm(`Send ${order.customer_name} the balance invoice for ₦${Number(order.balance_due).toLocaleString("en-NG")}? The normal invoice fee applies.`)) {
            balance.mutate(order);
          }
        }}
        className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
        Send balance invoice
      </button>}
      <Measurements requestId={order.id} />
      {order.fulfilment_method === "delivery" && order.stage !== "completed" && <RiderLinkPanel order={order} />}
      <div className="flex flex-wrap items-center gap-3">
        {order.next_statuses.map(next => <button key={next.status} type="button" disabled={progress.isPending}
          onClick={() => {
            if (next.status === "completed" && !window.confirm(completeQuestion(order))) return;
            progress.mutate({ id: order.id, status: next.status });
          }}
          className="min-h-11 rounded-xl border border-slate-300 px-3 font-medium disabled:opacity-50">
          {next.status === "ready" && order.fulfilment_method === "pickup" ? "Mark ready for pickup" : ACTION[next.status]}
        </button>)}
        <a className="min-h-11 content-center underline" href={`/dashboard/invoices/${encodeURIComponent(order.invoice_id)}`}>Invoice</a>
        {order.appointment && order.appointment.confirmation !== "cancelled" && order.next_statuses.length > 0
          && order.needed_by && new Date(order.needed_by) > new Date() && <SellerReschedule requestId={order.id} />}
        {order.appointment && !["cancelled", "no_show"].includes(order.appointment.confirmation) && order.next_statuses.length > 0
          && order.needed_by && new Date(order.needed_by) <= new Date() && <button type="button" className="min-h-11 underline"
          disabled={noShow.isPending} onClick={() => {
            if (window.confirm(`Mark ${order.customer_name} as a no-show? The invoice stays; any deposit follows your cancellation policy.`)) noShow.mutate(order.id);
          }}>Mark no-show</button>}
        {order.tracking_url && <button type="button" className="min-h-11 underline" onClick={() => void copy(order)}>
          {copied === order.id ? "Tracking link copied" : "Copy tracking link"}
        </button>}
      </div>
    </article>)}
    {offset > 0 && <button className="mr-3 min-h-11 underline" onClick={() => setOffset(offset - requestLimit)}>Previous orders</button>}
    {offset + requestLimit < total && <button className="min-h-11 underline" onClick={() => setOffset(offset + requestLimit)}>Next orders</button>}
  </section>;
}
