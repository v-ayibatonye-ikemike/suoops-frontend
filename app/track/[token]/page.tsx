import type { Metadata } from "next";

import { getConfig } from "@/lib/config";
import { PoweredByLink } from "@/components/powered-by-link";
import { orderUpdatesLink } from "@/constants/whatsapp";
import type { TrackingStay } from "@/features/stays/types";
import type { CustomerAppointment } from "@/api/appointments";
import { AppointmentPanel, RebookOptOut } from "./appointment-panel";
import { LiveDelivery, type DeliveryInfo } from "./live-delivery";
import { StayStatus } from "./stay-status";

type Tracking = {
  store: { name: string | null; slug: string | null; logo_url: string | null; whatsapp_url: string | null };
  stage: string;
  stage_label: string;
  steps: { key: string; label: string; done: boolean }[];
  fulfilment_method: "pickup" | "delivery" | null;
  needed_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  amount: string;
  lines: { description: string; quantity: number; product_id?: number | null }[];
  deposit_amount?: string | null;
  // Delivery jobs a dispatch business runs for a merchant: amount is what the receiver pays (never the fee).
  merchant_job?: boolean;
  cod_amount?: string | null;
  already_paid?: boolean;
  pay_url: string | null;
  payment_confirmation: "suoops" | "business" | "under_review" | null;
  delivery?: DeliveryInfo | null;
  stay?: TrackingStay | null;
  appointment?: CustomerAppointment | null;
  rebook_opt_out?: boolean;
};

type RouteProps = { params: Promise<{ token: string }>; searchParams?: Promise<{ stop?: string | string[] }> };

export const metadata: Metadata = { title: "Order status", robots: { index: false, follow: false } };

async function fetchTracking(token: string): Promise<Tracking | null> {
  const { apiBaseUrl } = getConfig();
  const res = await fetch(`${apiBaseUrl}/public/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load this order right now.");
  return (await res.json()) as Tracking;
}

const when = (iso: string) => new Date(iso).toLocaleString("en-NG", {
  weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
});

const naira = (amount: string) => `₦${Number(amount).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

const CLOSED: Record<string, string> = {
  declined: "The seller could not take this order request. No payment was taken.",
  cancelled: "This order's invoice was cancelled. Contact the seller if you think this is a mistake.",
};

export default async function TrackOrderPage({ params, searchParams }: RouteProps) {
  const { token } = await params;
  const stopRebook = (await searchParams)?.stop === "rebook";
  let order: Tracking | null = null;
  let errored = false;
  try {
    order = await fetchTracking(token);
  } catch {
    errored = true;
  }
  if (!order) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">{errored ? "Couldn’t load your order" : "Order not found"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {errored ? "Check your connection and refresh this page." : "Check that you opened the full tracking link."}
        </p>
      </main>
    );
  }
  const name = order.store.name || "Store";
  const closed = order.appointment?.status === "cancelled"
    ? "This booking was cancelled. Contact the business if you have questions."
    : CLOSED[order.stage];
  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8 text-slate-900">
      <header className="flex items-center gap-3">
        {order.store.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={order.store.logo_url} alt="" className="h-12 w-12 rounded-xl border object-contain" />
        ) : (
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-lg font-bold text-white">{name[0]?.toUpperCase()}</div>
        )}
        <div className="min-w-0">
          <p className="break-words font-semibold">{name}</p>
          <p className="text-xs text-slate-500">Order status</p>
        </div>
      </header>

      <section aria-labelledby="stage" className="mt-6 rounded-2xl border p-5">
        <h1 id="stage" className="text-2xl font-bold">{order.stage_label}</h1>
        {closed && <p className="mt-2 text-sm text-slate-600">{closed}</p>}
        {order.needed_by && !closed && !order.appointment && <p className="mt-2 text-sm">Needed by {when(order.needed_by)}</p>}
        {order.fulfilment_method && !closed && (
          <p className="mt-1 text-sm text-slate-600">{order.fulfilment_method === "pickup" ? "Pickup" : "Delivery"}</p>
        )}
        {order.pay_url && (
          <a href={order.pay_url} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white">
            View and pay invoice
          </a>
        )}
      </section>

      {order.steps.length > 0 && (
        <ol className="mt-6 space-y-3" aria-label="Order progress">
          {order.steps.map(step => (
            <li key={step.key} className="flex items-center gap-3 text-sm">
              <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full text-xs ${step.done ? "bg-emerald-600 text-white" : "border border-slate-300"}`}>
                {step.done ? "✓" : ""}
              </span>
              <span className={step.done ? "font-medium" : "text-slate-500"}>
                {step.label}<span className="sr-only">{step.done ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {stopRebook && <RebookOptOut token={token} alreadyOff={Boolean(order.rebook_opt_out)} />}

      {order.appointment && <AppointmentPanel token={token} initial={order.appointment} storeName={name} />}

      {order.stay && <StayStatus stay={order.stay} payUrl={order.pay_url} hostContact={order.store.whatsapp_url} token={token} />}

      {order.delivery && !closed && <LiveDelivery token={token} stage={order.stage} delivery={order.delivery} />}

      <section aria-labelledby="items" className="mt-6 border-t pt-4 text-sm">
        <h2 id="items" className="font-semibold">Your order</h2>
        <ul className="mt-2 space-y-1">
          {order.lines.map((line, index) => (
            <li key={index} className="flex justify-between gap-3"><span className="break-words">{line.description}</span><span>× {line.quantity}</span></li>
          ))}
        </ul>
        {order.merchant_job ? (
          order.cod_amount
            ? <p className="mt-3 flex justify-between font-semibold"><span>To pay on delivery</span><span>{naira(order.cod_amount)}</span></p>
            : <p className="mt-3 font-semibold text-emerald-700">Already paid — nothing to pay on delivery</p>
        ) : (
          <>
            <p className="mt-3 flex justify-between font-semibold"><span>Total</span><span>{naira(order.amount)}</span></p>
            {order.deposit_amount && <p className="mt-1 flex justify-between text-slate-600"><span>Deposit</span><span>{naira(order.deposit_amount)}</span></p>}
            {order.cod_amount && <p className="mt-1 flex justify-between text-slate-700"><span>To pay on delivery</span><span>{naira(order.cod_amount)}</span></p>}
          </>
        )}
        {order.updated_at && <p className="mt-3 text-xs text-slate-500">Last update {when(order.updated_at)}</p>}
      </section>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        {order.store.whatsapp_url && <a className="inline-flex min-h-11 items-center font-semibold underline" href={order.store.whatsapp_url}>Message {name}</a>}
        {!closed && order.stage !== "completed" && (
          <a className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 font-semibold"
            href={orderUpdatesLink(token, name)} target="_blank" rel="noopener noreferrer">Get updates on WhatsApp</a>
        )}
        {order.store.slug && order.stage === "completed" && (
          <a className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white"
            href={`/store/${encodeURIComponent(order.store.slug)}?reorder=${encodeURIComponent(token)}`}>Order again</a>
        )}
        {order.store.slug && <a className="inline-flex min-h-11 items-center underline" href={`/store/${encodeURIComponent(order.store.slug)}`}>Visit store</a>}
      </div>
      <PoweredByLink surface="track" className="mt-8" />
    </main>
  );
}
