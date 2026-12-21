"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ConciergeSetup } from "./concierge-setup";

function Concierge() {
  const params = useSearchParams();
  const router = useRouter();
  const id = Number(params.get("id"));
  const [lookup, setLookup] = useState("");
  if (Number.isInteger(id) && id > 0) return <ConciergeSetup key={id} businessId={id} />;
  return <div className="space-y-3">
    <h1 className="text-2xl font-bold text-slate-900">Concierge setup</h1>
    <p className="text-slate-500">Open a business from Businesses or Onboard, or enter its ID.</p>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); router.push(`/admin/concierge?id=${Number(lookup)}`); }}>
      <input aria-label="Business ID" inputMode="numeric" className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        value={lookup} onChange={e => setLookup(e.target.value.replace(/\D/g, ""))} />
      <button className="rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white" disabled={!lookup}>Open</button>
    </form>
  </div>;
}

export default function ConciergePage() {
  return <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}><Concierge /></Suspense>;
}
