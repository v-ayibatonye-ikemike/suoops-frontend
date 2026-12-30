"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, MessageCircle, RefreshCw } from "lucide-react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";

export interface OnboardedBusiness {
  id: number;
  name: string | null;
  business_name: string | null;
  phone: string | null;
  created_at: string | null;
  last_login: string | null;
  invoices: number;
  first_invoice_at: string | null;
  business_niche?: string | null;
  business_niche_label?: string | null;
}

export interface RecentOnboardings {
  total: number;
  activated: number;
  activation_rate: number;
  items: OnboardedBusiness[];
}

const DAY = 86_400_000;

export function waLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

function nudgeText(b: OnboardedBusiness) {
  const first = (b.name || "").split(" ")[0] || "there";
  return (
    `Hi ${first}, it's SuoOps 👋 Ready to send your first invoice for ${b.business_name || "your business"}? ` +
    `Just reply on our WhatsApp with: invoice Customer 08012345678, 5000 item — your customer gets a PDF and a pay link.`
  );
}

function ago(iso: string | null) {
  if (!iso) return "—";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

export function useRecentOnboardings() {
  const { authFetch } = useAdminAuth();
  const [data, setData] = useState<RecentOnboardings | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const res = await authFetch(`${API}/admin/sme-onboard/recent?limit=20`);
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      setError("Couldn't load recent onboardings");
    }
  }, [authFetch]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load };
}

export function RecentOnboardingsPanel({
  data,
  error,
  onReload,
}: {
  data: RecentOnboardings | null;
  error: string;
  onReload: () => void;
}) {
  return (
    <section aria-labelledby="recent-heading" className="bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between gap-3 p-4 border-b border-slate-100">
        <div>
          <h2 id="recent-heading" className="font-semibold text-slate-900">
            Recently onboarded
          </h2>
          <p className="text-xs text-slate-500">
            Activated = sent at least one invoice. Nudge anyone who hasn&apos;t after a couple of days.
          </p>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50"
          aria-label="Refresh recent onboardings"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error && <p className="p-4 text-sm text-red-600">{error}</p>}
      {!error && !data && <p className="p-4 text-sm text-slate-400">Loading…</p>}
      {data && data.items.length === 0 && (
        <p className="p-6 text-sm text-slate-500 text-center">
          No concierge onboardings yet. Your first one will show up here.
        </p>
      )}
      {data && data.items.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {data.items.map((b) => {
            const activated = b.invoices > 0;
            const stale = !activated && b.created_at && Date.now() - new Date(b.created_at).getTime() > 2 * DAY;
            return (
              <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                {activated ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" aria-hidden />
                ) : (
                  <Clock className={`h-5 w-5 shrink-0 ${stale ? "text-amber-500" : "text-slate-300"}`} aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {b.business_name || b.name || `User #${b.id}`}
                    {b.business_niche_label && (
                      <span className="ml-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-normal text-slate-600">
                        {b.business_niche_label}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {b.name} · onboarded {ago(b.created_at)}
                    {activated
                      ? ` · ${b.invoices} invoice${b.invoices === 1 ? "" : "s"}, first ${ago(b.first_invoice_at)}`
                      : " · no invoice yet"}
                  </p>
                </div>
                {!activated && b.phone && (
                  <a
                    href={waLink(b.phone, nudgeText(b))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg ${
                      stale
                        ? "bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                    Nudge
                  </a>
                )}
                <a
                  href={`/admin/concierge?id=${b.id}`}
                  className="text-xs text-emerald-700 hover:underline whitespace-nowrap"
                >
                  Set up page
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
