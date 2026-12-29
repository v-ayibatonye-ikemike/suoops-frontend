"use client";

import { useEffect, useState } from "react";

import { getConfig } from "@/lib/config";
import { RiderMap, type RiderPosition } from "@/features/storefront/rider-map";

export type DeliveryInfo = {
  pickup_area: string | null;
  dropoff_area: string | null;
  is_job: boolean;
  rider_name: string | null;
  rider_phone: string | null;
  location: RiderPosition | null;
};

const POLL_MS = 20_000;

/** Pickup → drop-off and, while out for delivery, the rider's latest position (refreshed every 20s). */
export function LiveDelivery({ token, stage, delivery }: { token: string; stage: string; delivery: DeliveryInfo }) {
  const [current, setCurrent] = useState({ stage, delivery });
  const moving = current.stage === "out_for_delivery";

  useEffect(() => {
    if (!moving) return;
    const { apiBaseUrl } = getConfig();
    let active = true;
    const id = window.setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`${apiBaseUrl}/public/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!res.ok) return;
        const body = await res.json() as { stage: string; delivery: DeliveryInfo | null };
        if (active && body.delivery) setCurrent({ stage: body.stage, delivery: body.delivery });
      } catch {
        // Keep showing the last position; the next poll retries.
      }
    }, POLL_MS);
    return () => { active = false; window.clearInterval(id); };
  }, [moving, token]);

  const { delivery: info } = current;
  return <section aria-labelledby="delivery" className="mt-6 space-y-3 rounded-2xl border p-5 text-sm">
    <h2 id="delivery" className="font-semibold">Delivery</h2>
    {info.pickup_area && <p>From {info.pickup_area} → to {info.dropoff_area ?? "your address"}</p>}
    {!info.pickup_area && info.dropoff_area && <p>To {info.dropoff_area}</p>}
    {current.stage === "completed" && <p className="font-medium">Delivered.</p>}
    {moving && <>
      {info.rider_name && <p className="font-medium">{info.rider_name} is on the way.</p>}
      {info.rider_phone && <a href={`tel:${info.rider_phone}`}
        className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 font-semibold">Call rider</a>}
      {info.location ? <RiderMap location={info.location} />
        : <p className="text-slate-600">The rider&apos;s location will show here once they share it.</p>}
      <p className="text-xs text-slate-500">
        The location updates when the rider shares it from their delivery page or sends it on WhatsApp, so it may be a
        few minutes old. For a continuous view, ask the rider or seller to share WhatsApp live location with you.
      </p>
    </>}
  </section>;
}
