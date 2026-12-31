"use client";

import { useEffect, useState } from "react";
import { Filter } from "lucide-react";

import { funnelRows, sourceRows, type FunnelResponse } from "./funnel-math";

const WINDOWS = [7, 30, 90] as const;
type FunnelState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; data: FunnelResponse };

export function NewUserFunnel({ token, apiUrl }: { token: string | null; apiUrl: string }) {
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(30);
  const [state, setState] = useState<FunnelState>({ status: "loading" });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setState({ status: "loading" });
    fetch(`${apiUrl}/admin/funnel?days=${days}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as FunnelResponse;
        if (!Array.isArray(data?.stages)) throw new Error("bad shape");
        if (!cancelled) setState({ status: "ready", data: { ...data, by_source: data.by_source ?? [] } });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "unavailable" });
      });
    return () => {
      cancelled = true;
    };
  }, [token, apiUrl, days]);

  const rows = state.status === "ready" ? funnelRows(state.data.stages) : [];
  const sources = state.status === "ready" ? sourceRows(state.data.by_source) : [];

  return (
    <section aria-labelledby="new-user-funnel-title" className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Filter className="h-5 w-5 text-[#0B3B2E]" aria-hidden />
          <div>
            <h3 id="new-user-funnel-title" className="text-lg font-semibold text-slate-900">New user funnel</h3>
            <p className="text-xs text-slate-500">Signups in the last {days} days and how far they got</p>
          </div>
        </div>
        <div role="group" aria-label="Funnel window" className="inline-flex rounded-lg bg-[#E8F5EE] p-1">
          {WINDOWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={days === option}
              onClick={() => setDays(option)}
              className={`min-h-9 rounded-md px-3 text-sm font-semibold ${
                days === option ? "bg-[#0B3B2E] text-white" : "text-[#0B3B2E] hover:bg-white"
              }`}
            >
              {option}d
            </button>
          ))}
        </div>
      </div>

      {state.status === "loading" && (
        <div role="status" className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-8 animate-pulse rounded bg-slate-100" />)}
          <span className="sr-only">Loading funnel</span>
        </div>
      )}

      {state.status === "unavailable" && (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          Funnel unavailable. The API may not support it yet — try again after the next backend deploy.
        </p>
      )}

      {state.status === "ready" && (
        <>
          <ol className="space-y-3">
            {rows.map((row) => (
              <li key={row.key}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium text-slate-800">{row.label}</span>
                  <span className="text-slate-600">
                    <strong className="text-slate-900">{row.count.toLocaleString()}</strong>
                    {" · "}{row.pctOfSignedUp}% of signups
                    {row.stepConversion !== null && <span className="text-slate-500"> · {row.stepConversion}% from previous</span>}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-[#E8F5EE]">
                  <div
                    className="h-full rounded-full bg-[#16B364]"
                    style={{ width: `${Math.max(row.pctOfSignedUp, row.count > 0 ? 2 : 0)}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>

          <h4 className="mt-6 text-sm font-semibold text-slate-900">By source</h4>
          {sources.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No signups with a source in this window.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Source</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Signed up</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">First invoice</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">First paid</th>
                    <th scope="col" className="py-2 text-right font-medium">Paid %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sources.map((row) => (
                    <tr key={row.source}>
                      <td className="py-2 pr-3 font-medium text-slate-800">{row.source || "unknown"}</td>
                      <td className="py-2 pr-3 text-right">{row.signed_up.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-right">{row.first_invoice.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-right">{row.first_paid.toLocaleString()}</td>
                      <td className="py-2 text-right font-semibold text-[#0B3B2E]">{row.paidPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
