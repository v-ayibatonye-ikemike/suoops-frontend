"use client";

import { useCallback, useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";

export interface IntegrityAlert {
  id: number;
  check: string;
  label: string;
  subject: string;
  user_id: number | null;
  business_name: string | null;
  amount_kobo: number | null;
  details: Record<string, unknown>;
  first_seen_at: string;
  last_seen_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
}

interface AlertList {
  total: number;
  open_by_check: Record<string, number>;
  items: IntegrityAlert[];
}

const naira = (kobo: number) =>
  `${kobo < 0 ? "−" : ""}₦${(Math.abs(kobo) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;

export function FinancialIntegrity() {
  const { token, authFetch, user } = useAdminAuth();
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [data, setData] = useState<AlertList | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await authFetch(`${API}/admin/integrity/alerts?status=${status}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError("");
    } catch {
      setError("Could not load financial integrity alerts.");
    }
  }, [token, authFetch, status]);

  useEffect(() => { void load(); }, [load]);

  async function act(path: string, body?: object) {
    setBusy(true);
    try {
      const res = await authFetch(`${API}/admin/integrity/${path}`, {
        method: "POST", headers, body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const detail = (await res.json().catch(() => ({}))) as { detail?: unknown };
        throw new Error(typeof detail.detail === "string" ? detail.detail : "Action failed.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const superAdmin = user?.is_super_admin === true;
  const openTotal = Object.values(data?.open_by_check ?? {}).reduce((sum, n) => sum + n, 0);

  return (
    <section aria-labelledby="integrity-title" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="integrity-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Scale className="h-5 w-5 text-slate-600" aria-hidden /> Financial integrity
          </h2>
          <p className="text-sm text-slate-500">
            Daily checks of wallets, top-ups and invoice fees against the ledger and verified payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label="Alert status" value={status} onChange={(e) => setStatus(e.target.value as "open" | "resolved")}
            className="min-h-11 rounded-md border border-slate-300 px-2 text-sm">
            <option value="open">Open ({openTotal})</option>
            <option value="resolved">Resolved</option>
          </select>
          {superAdmin && (
            <button type="button" disabled={busy} onClick={() => void act("run")}
              className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
              Run checks now
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {!data && !error && <p role="status" className="mt-3 text-sm text-slate-500">Loading alerts…</p>}
      {data && data.items.length === 0 && (
        <p className="mt-3 text-sm text-slate-500">{status === "open" ? "No open alerts. Balances and fees reconcile." : "No resolved alerts."}</p>
      )}
      <ul className="mt-3 divide-y divide-slate-100">
        {data?.items.map((alert) => (
          <li key={alert.id} className="space-y-2 py-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold text-slate-900">{alert.label}</p>
              {alert.amount_kobo != null && <span className="font-mono text-slate-700">{naira(alert.amount_kobo)}</span>}
            </div>
            <p className="text-slate-600">
              {alert.business_name ? `${alert.business_name} (user ${alert.user_id})` : alert.user_id ? `User ${alert.user_id}` : "No account"}
              {" · "}<span className="font-mono text-xs">{alert.subject}</span>
              {" · "}last seen {new Date(alert.last_seen_at).toLocaleString("en-NG")}
            </p>
            {alert.resolution_note && <p className="text-slate-600">Resolution: {alert.resolution_note}</p>}
            {status === "open" && superAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`note-${alert.id}`}>Resolution note</label>
                <input id={`note-${alert.id}`} value={notes[alert.id] ?? ""} placeholder="What you found and did (10+ characters)"
                  onChange={(e) => setNotes((prev) => ({ ...prev, [alert.id]: e.target.value }))}
                  className="min-h-11 flex-1 rounded-md border border-slate-300 px-2" maxLength={500} />
                <button type="button" disabled={busy || (notes[alert.id] ?? "").trim().length < 10}
                  onClick={() => {
                    const drift = alert.check === "wallet_drift";
                    if (drift && !window.confirm("Accept the current wallet balance and record an audited ledger adjustment?")) return;
                    void act(`alerts/${alert.id}/resolve`, { note: notes[alert.id].trim() });
                  }}
                  className="min-h-11 rounded-md bg-slate-900 px-3 font-medium text-white disabled:opacity-50">
                  {alert.check === "wallet_drift" ? "Accept balance & resolve" : "Resolve"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {status === "open" && !superAdmin && (data?.items.length ?? 0) > 0 && (
        <p className="mt-2 text-xs text-slate-500">A super-admin must investigate and resolve these alerts.</p>
      )}
    </section>
  );
}
