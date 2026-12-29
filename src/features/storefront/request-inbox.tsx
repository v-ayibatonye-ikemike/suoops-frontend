"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getOnlinePaymentsStatus } from "@/api/payments-storefront";
import { dismissRequest, getRequests, requestKey, requestLimit, type StorefrontRequest } from "@/api/storefront-requests";
import { Drawer } from "@/components/ui/drawer";
import { BankDetailsRequiredGate } from "@/features/dashboard/bank-details-required-gate";
import { InvoiceCreateForm } from "@/features/invoices/invoice-create-form";
import { Measurements } from "./measurements";
import { RequestPhoto } from "./reference-photo";

function useRequests(offset: number) {
  return useQuery({
    queryKey: [...requestKey, offset],
    queryFn: () => getRequests(offset),
    refetchInterval: 60_000,
    retry: false,
  });
}

export function RequestNotification() {
  const { data, isError } = useRequests(0);
  return <Link href="/dashboard/storefront/orders" className="my-3 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
    <span role="status">{isError ? "Request count unavailable" : data ? `${data.total} pending invoice request${data.total === 1 ? "" : "s"}` : "Checking requests…"}</span>
    <span className="font-semibold underline">Review requests →</span>
  </Link>;
}

export function RequestInbox() {
  const client = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [review, setReview] = useState<StorefrontRequest | null>(null);
  const requests = useRequests(offset);
  const payments = useQuery({
    queryKey: ["onlinePaymentsStatus"],
    queryFn: getOnlinePaymentsStatus,
    enabled: Boolean(requests.data?.total || review),
    refetchInterval: 60_000,
    retry: false,
  });
  const dismiss = useMutation({
    mutationFn: dismissRequest,
    onSuccess: () => client.invalidateQueries({ queryKey: requestKey }),
  });
  const manual = payments.isSuccess && payments.data.enabled === false;
  const total = requests.data?.total ?? 0;
  return <section aria-label="Invoice requests" className="space-y-3 rounded-2xl border bg-white p-4 text-sm">
    <h2 className="text-lg font-bold">Pending invoice requests{requests.data && ` (${total})`}</h2>
    {requests.isLoading && <p role="status">Loading requests…</p>}
    {requests.isError && <p role="alert">Could not load requests. <button className="underline" onClick={() => void requests.refetch()}>Retry</button></p>}
    {total > 0 && <>
      <p>These are unpaid requests, not confirmed orders. Confirm stock and delivery with the buyer.</p>
      {payments.isError ? <p role="alert">Cannot confirm payment settings. <button className="underline" onClick={() => void payments.refetch()}>Retry payment settings</button></p>
        : payments.data?.enabled && <p>Online payments are enabled. Ask buyers to check out online instead, then dismiss their requests.</p>}
    </>}
    {dismiss.isError && <p role="alert">Unable to dismiss this request. Please try again.</p>}
    {requests.data?.items.map(request => {
      const logged = request.source === "seller";
      return <article key={request.id} className="space-y-2 break-words border-t pt-3">
      <h3 className="font-semibold">{request.customer_name} · ₦{Number(request.amount).toLocaleString("en-NG")}</h3>
      {logged ? <>
        <p><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">Logged by you</span></p>
        <p className="text-slate-600">{[request.customer_phone, request.customer_email].filter(Boolean).join(" · ")}</p>
      </> : <p className="text-slate-600">
        {[request.has_phone && "WhatsApp", request.has_email && "email"].filter(Boolean).join(" and ") || "Contact"} provided. Contact details appear after you send the invoice.
      </p>}
      {request.needed_by && <p className="font-medium">{request.duration_minutes ? "Booking" : "Needed by"} {new Date(request.needed_by).toLocaleString("en-NG", {
        weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
      })}{request.duration_minutes ? ` · ${request.duration_minutes} min` : ""}</p>}
      {request.fulfilment_method === "pickup" && <p>Pickup</p>}
      {request.fulfilment_method === "delivery" && (logged
        ? <p>{request.pickup_address ? `Pick up: ${request.pickup_address} → Drop off: ` : "Delivery to "}{request.delivery_address}</p>
        : <p>{request.delivery_area ? `Delivery area: ${request.delivery_area}` : "Delivery requested"}</p>)}
      {request.notes && <p className="whitespace-pre-line text-slate-600">Note: {request.notes}</p>}
      {request.has_photo && <PhotoToggle id={request.id} />}
      <time className="text-xs text-slate-600" dateTime={request.created_at}>{new Date(request.created_at).toLocaleString("en-NG")}</time>
      <ul>{request.lines.map((line, index) => <li key={index}>{line.quantity} × {line.description} · ₦{line.unit_price.toLocaleString("en-NG")} each</li>)}</ul>
      {(request.has_phone || request.has_email) && <Measurements requestId={request.id} />}
      <div className="flex flex-wrap gap-3">
        {(manual || logged) && <button className="min-h-11 rounded-xl bg-brand-evergreen px-4 text-white" disabled={dismiss.isPending}
          onClick={() => setReview(request)}>Review & create invoice</button>}
        <button className="min-h-11 underline" disabled={dismiss.isPending} onClick={() => {
          if (window.confirm(`Dismiss the request from ${request.customer_name} without invoicing?`)) dismiss.mutate(request.id);
        }}>Dismiss</button>
      </div>
    </article>;
    })}
    {offset > 0 && <button className="mr-3 min-h-11 underline" onClick={() => setOffset(offset - requestLimit)}>Previous requests</button>}
    {offset + requestLimit < total && <button className="min-h-11 underline" onClick={() => setOffset(offset + requestLimit)}>Next requests</button>}
    {review && <Drawer open onClose={() => setReview(null)} title={review.source === "seller" ? "Create invoice" : "Review manual invoice"}>
      {manual || review.source === "seller" ? <BankDetailsRequiredGate><InvoiceCreateForm embedded storefrontRequest={review} /></BankDetailsRequiredGate>
        : <p role="alert">Manual invoicing is unavailable. Check your online payment settings.</p>}
    </Drawer>}
  </section>;
}

function PhotoToggle({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  return <div>
    <button type="button" className="min-h-11 underline" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? "Hide" : "View"} reference photo
    </button>
    {open && <RequestPhoto id={id} />}
  </div>;
}
