"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { Download } from "lucide-react";

import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import { useTeamRole } from "@/features/settings/use-team-role";

export const RECORDS_PROMISE = "Your records are yours. Download them anytime.";

const EXPORT_FALLBACK = "Could not prepare your records. Please try again in a little while.";

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") return blob.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

// Blob downloads return error bodies as a Blob, so read the JSON `detail` out of it.
async function exportErrorMessage(err: unknown): Promise<string> {
  const data: unknown = isAxiosError(err) ? err.response?.data : undefined;
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await readBlobText(data)) as { detail?: unknown };
      if (typeof body?.detail === "string" && body.detail.trim()) return body.detail;
    } catch {
      /* not JSON — use the generic message */
    }
    return EXPORT_FALLBACK;
  }
  return getApiErrorMessage(err, EXPORT_FALLBACK);
}

export function RecordsExportSection() {
  const { isAdmin, loading } = useTeamRole();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const response = await apiClient.get<Blob>("/records/export", { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      try {
        link.href = url;
        link.download = `suoops-records-${new Date().toISOString().slice(0, 10)}.zip`;
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
      }
    } catch (err) {
      setError(await exportErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-brand-border bg-white p-4" aria-labelledby="records-export-title">
      <h3 id="records-export-title" className="text-sm font-semibold text-brand-text">Download all my records</h3>
      <p className="mt-1 text-sm text-brand-text">{RECORDS_PROMISE}</p>
      <p className="mt-1 text-xs leading-relaxed text-brand-textMuted">
        One ZIP file with spreadsheets (CSV) of your customers, invoices and items, payments, orders and
        bookings, and expenses — ready for Excel, Google Sheets or your accountant.
      </p>
      {!loading && !isAdmin ? (
        <p className="mt-3 text-sm text-brand-textMuted">Only the account owner can download all records.</p>
      ) : (
        <button type="button" onClick={() => void download()} disabled={busy || loading}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-border bg-white px-3 text-sm font-semibold text-brand-jadeText disabled:opacity-60">
          <Download aria-hidden size={16} />{busy ? "Preparing your records…" : "Download all my records"}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-900">{error}</p>}
    </section>
  );
}
