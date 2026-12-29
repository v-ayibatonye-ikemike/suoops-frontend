"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SUOOPS_WHATSAPP } from "@/constants/whatsapp";
import { getConfig } from "@/lib/config";
import { updatedAgo, useNow } from "@/features/storefront/rider-map";

type Ride = {
  store: { name: string | null; phone: string | null };
  stage: string;
  stage_label: string;
  confirmed: boolean;
  actions: ("out_for_delivery" | "completed")[];
  sharing: boolean;
  location_updated_at: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  is_job: boolean;
  needed_by: string | null;
  lines: { description: string; quantity: number }[];
  suoops_whatsapp?: string | null;
};

/** Send at most one position every 15 seconds. */
const SEND_EVERY_MS = 15_000;

const mapsLink = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

export function RiderView({ token }: { token: string }) {
  const base = `${getConfig().apiBaseUrl}/public/ride/${encodeURIComponent(token)}`;
  const [ride, setRide] = useState<Ride | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "error" | "ready">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);
  const now = useNow(15_000);

  const load = useCallback(async () => {
    try {
      const res = await fetch(base, { cache: "no-store" });
      if (res.status === 404) return setState("missing");
      if (!res.ok) return setState("error");
      const body = await res.json() as Ride;
      setRide(body);
      setSentAt(body.location_updated_at);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [base]);

  useEffect(() => { void load(); }, [load]);

  const stopSharing = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation?.clearWatch(watchId.current);
    watchId.current = null;
    setSharing(false);
  }, []);
  useEffect(() => stopSharing, [stopSharing]);

  const send = useCallback(async (lat: number, lng: number) => {
    const at = Date.now();
    if (at - lastSent.current < SEND_EVERY_MS) return;
    lastSent.current = at;
    try {
      const res = await fetch(`${base}/location`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat, lng }),
      });
      if (res.status === 409 || res.status === 404) {
        stopSharing();
        void load();
        return;
      }
      if (res.ok) {
        const body = await res.json() as { updated_at: string | null };
        if (body.updated_at) setSentAt(body.updated_at);
      }
    } catch {
      // Network blip: the next position retries.
    }
  }, [base, load, stopSharing]);

  const startSharing = () => {
    if (!navigator.geolocation) {
      setError("This phone can't share location from the browser. Share WhatsApp live location instead.");
      return;
    }
    setError(null);
    setSharing(true);
    lastSent.current = 0;
    watchId.current = navigator.geolocation.watchPosition(
      position => void send(position.coords.latitude, position.coords.longitude),
      failure => {
        stopSharing();
        setError(failure.code === failure.PERMISSION_DENIED
          ? "Location is blocked. Allow location for this site in your browser settings, or share WhatsApp live location."
          : "Couldn't get your location. Move to an open area and try again.");
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    );
  };

  const move = async (status: "out_for_delivery" | "completed") => {
    if (status === "completed" && !window.confirm("Mark this order as delivered?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${base}/status`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      if (!res.ok) setError("Couldn't update this delivery. Refresh and try again.");
      if (status === "completed") stopSharing();
      await load();
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (state !== "ready" || !ride) {
    return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">
        {state === "loading" ? "Loading delivery…" : state === "missing" ? "Delivery link not found" : "Couldn’t load this delivery"}
      </h1>
      {state === "missing" && <p className="mt-2 text-sm text-slate-600">The seller may have replaced this link. Ask them for the new one.</p>}
      {state === "error" && <button className="mx-auto mt-4 min-h-11 underline" onClick={() => void load()}>Try again</button>}
    </main>;
  }

  const store = ride.store.name || "the seller";
  const done = ["completed", "declined", "cancelled"].includes(ride.stage);
  return <main className="mx-auto min-h-screen max-w-md space-y-5 px-4 py-6 text-slate-900">
    <header>
      <p className="text-sm text-slate-500">Delivery for {store}</p>
      <h1 className="text-2xl font-bold">{ride.stage === "completed" ? "Delivered" : ride.stage_label}</h1>
    </header>
    {!ride.confirmed && !done && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      Waiting for {store} to confirm this order. Check back before you set off.
    </p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

    {!done && <section aria-label="Route" className="space-y-3 rounded-2xl border p-4 text-sm">
      {ride.pickup_address && <div>
        <h2 className="text-xs font-semibold uppercase text-slate-500">Pick up</h2>
        <p className="font-medium">{ride.pickup_address}</p>
        <a className="inline-flex min-h-11 items-center underline" href={mapsLink(ride.pickup_address)}
          target="_blank" rel="noopener noreferrer">Directions to pick-up</a>
      </div>}
      {ride.dropoff_address && <div>
        <h2 className="text-xs font-semibold uppercase text-slate-500">Drop off</h2>
        <p className="font-medium">{ride.dropoff_address}</p>
        <a className="inline-flex min-h-11 items-center underline" href={mapsLink(ride.dropoff_address)}
          target="_blank" rel="noopener noreferrer">Directions to drop-off</a>
      </div>}
      {ride.customer_name && <p>Customer: {ride.customer_name}</p>}
      {ride.needed_by && <p>Needed by {new Date(ride.needed_by).toLocaleString("en-NG", {
        weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
      })}</p>}
      <div className="flex flex-wrap gap-3">
        {ride.customer_phone && <a href={`tel:${ride.customer_phone}`}
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold">Call customer</a>}
        {ride.store.phone && <a href={`tel:${ride.store.phone}`}
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold">Call {store}</a>}
      </div>
    </section>}

    <section aria-labelledby="ride-items" className="text-sm">
      <h2 id="ride-items" className="font-semibold">{ride.is_job ? "Package" : "Items"}</h2>
      <ul className="mt-1">{ride.lines.map((line, index) => <li key={index}>{line.quantity} × {line.description}</li>)}</ul>
    </section>

    {!done && <div className="flex flex-col gap-3">
      {ride.actions.includes("out_for_delivery") && <button disabled={busy} onClick={() => void move("out_for_delivery")}
        className="min-h-12 rounded-xl bg-slate-900 px-4 font-semibold text-white disabled:opacity-50">Start delivery</button>}
      {ride.sharing && (sharing
        ? <button onClick={stopSharing} className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold">Stop sharing location</button>
        : <button onClick={startSharing} className="min-h-12 rounded-xl bg-emerald-700 px-4 font-semibold text-white">Share my location</button>)}
      {ride.actions.includes("completed") && <button disabled={busy} onClick={() => void move("completed")}
        className="min-h-12 rounded-xl border-2 border-emerald-700 px-4 font-semibold text-emerald-800 disabled:opacity-50">Delivered</button>}
    </div>}

    {ride.sharing && <p className="text-xs text-slate-600" role="status">
      {sharing ? "Sharing your location" : "Not sharing your location"}
      {sentAt ? ` · last sent ${updatedAgo(sentAt, now)}` : ""}. Your location only updates while this page is open
      and your screen is on.
    </p>}
    {!done && <WhatsAppLocationTip digits={ride.suoops_whatsapp || SUOOPS_WHATSAPP} />}
    {ride.stage === "completed" && <p className="text-sm">Thank you. This delivery is complete and your location is no longer shared.</p>}
  </main>;
}

function WhatsAppLocationTip({ digits }: { digits: string }) {
  const display = digits.length === 13 && digits.startsWith("234")
    ? `+234 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}` : `+${digits}`;
  return <section aria-label="Update location on WhatsApp" className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
    <p>
      Or send your current location to SuoOps on WhatsApp (<a className="font-semibold underline" href={`https://wa.me/${digits}`}
        target="_blank" rel="noopener noreferrer">{display}</a>) to update the customer&apos;s map.
    </p>
    <p>In the chat tap 📎 → Location → <strong>Send your current location</strong>. Live location can&apos;t be read, so send it again when you move.</p>
  </section>;
}
