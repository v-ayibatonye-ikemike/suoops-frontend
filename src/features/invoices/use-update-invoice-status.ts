"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "react-hot-toast";

import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import type { components } from "@/api/types";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { invalidateSalesQueries } from "./invalidate-sales-queries";

type InvoiceDetail = components["schemas"]["InvoiceOutDetailed"];
type InvoiceStatusUpdate = components["schemas"]["InvoiceStatusUpdate"];

export function getInvoiceStatusErrorMessage(error: unknown): string {
  return getApiErrorMessage(
    error,
    "We couldn't confirm the status update. Refresh the invoice to check its current status. If this continues, contact support with the invoice ID.",
  );
}

async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatusUpdate["status"],
): Promise<InvoiceDetail> {
  const { data } = await apiClient.patch<InvoiceDetail>(`/invoices/${invoiceId}`, { status });
  return data;
}

/** Set `toastErrors: false` when the caller shows the error inline, so it appears only once. */
export function useUpdateInvoiceStatus(
  invoiceId: string | null,
  { toastErrors = true }: { toastErrors?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const { completed } = useNextStep();

  const mutation = useMutation({
    mutationFn: (status: InvoiceStatusUpdate["status"]) => {
      if (!invoiceId) throw new Error("No invoice selected");
      return updateInvoiceStatus(invoiceId, status);
    },
    onMutate: async () => {
      if (!invoiceId) return;
      await queryClient.cancelQueries({ queryKey: ["invoice", invoiceId] });
    },
    onError: (error) => {
      if (toastErrors) toast.error(getInvoiceStatusErrorMessage(error));
    },
    onSuccess: (data) => {
      if (!invoiceId) return;
      queryClient.setQueryData(["invoice", invoiceId], data);
      invalidateSalesQueries(queryClient);
      toast.success(`Status updated to ${data.status}`);
      if (data.status === "paid" && data.invoice_type !== "expense") completed("payment_recorded", { invoiceId });
    },
    onSettled: () => {
      if (invoiceId) {
        queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      }
    },
  });

  const { reset } = mutation;
  useEffect(() => {
    reset();
  }, [invoiceId, reset]);

  return mutation;
}
