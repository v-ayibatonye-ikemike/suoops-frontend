"use client";

import { useEffect, useState } from "react";

export interface RiderPosition { lat: number; lng: number; updated_at: string }

/** "just now", "1 min ago", "12 min ago", "2 h ago". */
export function updatedAgo(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export const googleMapsUrl = ({ lat, lng }: { lat: number; lng: number }) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** Free OpenStreetMap embed with a marker; no map API key needed. */
export function RiderMap({ location, title = "Rider's last location" }: { location: RiderPosition; title?: string }) {
  const now = useNow();
  const pad = 0.008;
  const bbox = [location.lng - pad, location.lat - pad, location.lng + pad, location.lat + pad].join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${location.lat},${location.lng}`;
  return <div className="space-y-2">
    <iframe title={title} src={src} loading="lazy" referrerPolicy="no-referrer"
      className="h-56 w-full rounded-xl border" />
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-slate-600">Updated {updatedAgo(location.updated_at, now)}</p>
      <a className="inline-flex min-h-11 items-center font-semibold underline" href={googleMapsUrl(location)}
        target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
    </div>
  </div>;
}
