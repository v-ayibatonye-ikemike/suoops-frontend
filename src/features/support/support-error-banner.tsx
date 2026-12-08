"use client";

import { useEffect, useState } from "react";

export function SupportErrorBanner() {
  const [reference, setReference] = useState<string | null>(null);
  useEffect(() => {
    const show = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      setReference(typeof detail === "string" && /^(?:WEB-\d+|[a-f0-9]{32})$/.test(detail) ? detail : "");
    };
    window.addEventListener("suoops:support-error", show);
    return () => window.removeEventListener("suoops:support-error", show);
  }, []);
  if (reference === null) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-3 text-sm text-amber-950">
      <p>Something went wrong. Check before retrying. {reference.startsWith("WEB-") ? `Ticket recorded: ${reference}.` : reference ? `Error reference: ${reference}.` : "Automatic ticket reporting is unavailable."}</p>
      <a href={reference ? `/dashboard/support?reference=${encodeURIComponent(reference)}` : "/dashboard/support"} className="font-bold underline">Open Help &amp; tickets</a>
      <button type="button" onClick={() => setReference(null)} className="rounded border border-amber-700 px-3 py-1" aria-label="Dismiss support notice">Dismiss</button>
    </div>
  );
}
