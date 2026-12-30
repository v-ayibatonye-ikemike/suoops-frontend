"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { getAppOrigin } from "@/lib/share-link";

export function CopyInvoicePdfLink({ invoiceId, variant = "primary" }: { invoiceId: string; variant?: "primary" | "outline" }) {
  const [busy, setBusy] = useState(false);
  const [manualLink, setManualLink] = useState("");

  async function copyLink() {
    setBusy(true);
    let link: string;
    try {
      const { data } = await apiClient.post<{ token: string }>(
        `/invoices/${encodeURIComponent(invoiceId)}/pdf-share`,
      );
      if (!/^[A-Za-z0-9_-]{22}$/.test(data.token)) throw new Error("Invalid PDF share token");
      link = `${getAppOrigin()}/pdf/${data.token}`;
    } catch {
      toast.error("Could not create the PDF link. Refresh the invoice and try again.");
      setBusy(false);
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setManualLink("");
      toast.success("PDF link copied. It works for up to 7 days while the invoice is active and unpaid.");
    } catch {
      setManualLink(link);
      toast.error("Could not copy automatically. Copy the PDF link below.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button type="button" size="sm" variant={variant} onClick={copyLink} disabled={busy}>
        {busy ? "Creating link…" : "Copy PDF link"}
      </Button>
      {manualLink && (
        <label className="block text-xs">
          PDF link · valid for up to 7 days while the invoice is active and unpaid
          <input readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()}
            className="mt-1 block w-full rounded border border-brand-border p-2" />
        </label>
      )}
    </div>
  );
}
