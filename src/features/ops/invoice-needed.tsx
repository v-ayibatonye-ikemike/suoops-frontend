"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getOnlinePaymentsStatus } from "@/api/payments-storefront";
import { getRequest } from "@/api/storefront-requests";
import { Drawer } from "@/components/ui/drawer";
import { BankDetailsRequiredGate } from "@/features/dashboard/bank-details-required-gate";
import { InvoiceCreateForm } from "@/features/invoices/invoice-create-form";
import { formatNaira } from "@/features/stays/dates";

import { invoiceMerchant, opsError } from "./api";
import type { BoardItem } from "./types";

/** "No invoice yet" badge with a one-tap fix: every sale goes through a SuoOps invoice. */
export function InvoiceNeeded({ item, canInvoice }: { item: BoardItem; canInvoice: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const bill = useMutation({
    mutationFn: () => invoiceMerchant(item.merchant_id as number),
    onSuccess: (data) => {
      setMessage(`Invoice ${data.invoice_id} for ${formatNaira(data.amount)} sent to the merchant `
        + `(SuoOps fee ${formatNaira(data.suoops_fee)}).`);
      void queryClient.invalidateQueries({ queryKey: ["ops-board"] });
    },
    onError: (err) => setMessage(opsError(err, "Couldn't invoice the merchant.")),
  });
  if (!item.invoice_needed) return null;
  const merchantFee = item.invoice_needed === "merchant_fee";
  const act = () => {
    setMessage(null);
    if (!merchantFee) { setOpen(true); return; }
    if (window.confirm("Send the merchant one invoice for all their jobs not invoiced yet? "
      + "The normal SuoOps invoice fee applies.")) bill.mutate();
  };
  return <div className="space-y-1">
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-rose-50 px-2 py-1 text-xs font-medium text-rose-900">
        {merchantFee && item.stage !== "done" ? "Invoice merchant before dispatch" : "No invoice yet"}
      </span>
      {canInvoice && (!merchantFee || item.merchant_id !== null)
        ? <button type="button" disabled={bill.isPending} onClick={act}
          className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50">
          {merchantFee ? "Invoice merchant" : "Create invoice"}
        </button> : null}
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {open && <RequestInvoiceDrawer requestId={item.id} onClose={() => {
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["ops-board"] });
    }} />}
  </div>;
}

function RequestInvoiceDrawer({ requestId, onClose }: { requestId: number; onClose: () => void }) {
  const request = useQuery({ queryKey: ["storefront-request", requestId], queryFn: () => getRequest(requestId), retry: false });
  const payments = useQuery({ queryKey: ["onlinePaymentsStatus"], queryFn: getOnlinePaymentsStatus, retry: false });
  const data = request.data;
  const canManual = data && (data.source === "seller" || (payments.isSuccess && payments.data.enabled === false));
  return <Drawer open onClose={onClose} title="Create invoice">
    {request.isLoading && <p className="text-sm text-brand-textMuted">Loading the order…</p>}
    {request.isError && <p role="alert" className="text-sm text-rose-900">
      {opsError(request.error, "This order no longer needs an invoice. Refresh the board.")}
    </p>}
    {data && (canManual
      ? <BankDetailsRequiredGate><InvoiceCreateForm embedded storefrontRequest={data} /></BankDetailsRequiredGate>
      : payments.isSuccess && <p role="alert" className="text-sm">Online payments are on, so the buyer pays at checkout.
        Share your store link with them.</p>)}
  </Drawer>;
}
