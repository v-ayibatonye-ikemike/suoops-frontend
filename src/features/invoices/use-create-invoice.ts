"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { parseFeatureGateError, type FeatureGateParsed } from "@/lib/feature-gate";

import { apiClient } from "@/api/client";
import { activeOrdersKey, requestKey } from "@/api/storefront-requests";
import type { components } from "@/api/types";
import { trackInvoiceCreated } from "@/lib/gtag-events";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { invalidateSalesQueries } from "./invalidate-sales-queries";
import { trackIfFirstInvoice } from "./track-first-invoice";

import { type Invoice } from "./use-invoices";

export type InvoiceLineInput = components["schemas"]["InvoiceLineIn"];
export type InvoiceCreatePayload = components["schemas"]["InvoiceCreate"] & {
  invoice_type: "revenue" | "expense";
  storefront_request_id?: number;
  deposit_amount?: number;
  request_balance?: boolean;
  vendor_name?: string;
  category?: string;
  notes?: string;
  receipt_url?: string | null;
  merchant?: string | null;
  status?: string;
  channel?: string;
  input_method?: string;
  verified?: boolean;
};

type FeatureGateError = Error & { featureGate?: FeatureGateParsed };

async function createInvoice(payload: InvoiceCreatePayload): Promise<Invoice> {
  try {
    // Storefront request invoices always go to the buyer's contact, which the server fills in.
    const needsPdfToShare = payload.invoice_type === "revenue" && payload.storefront_request_id == null
      && !payload.customer_phone && !payload.customer_email;
    const { data } = await apiClient.post<Invoice>("/invoices/", payload, needsPdfToShare
      ? { params: { async_pdf: false } }
      : undefined);
    return data;
  } catch (err) {
    const gate = parseFeatureGateError(err);
    if (gate) {
      // Re-throw enriched Error for UI consumption
      const enriched: FeatureGateError = new Error(gate.message);
      enriched.featureGate = gate;
      throw enriched;
    }
    throw err;
  }
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  const { completed } = useNextStep();
  return useMutation({
    mutationFn: createInvoice,
    onSuccess: (invoice, payload) => {
      if (payload.storefront_request_id != null) {
        void queryClient.invalidateQueries({ queryKey: requestKey });
        void queryClient.invalidateQueries({ queryKey: activeOrdersKey });
      }
      trackInvoiceCreated();
      if (payload.invoice_type === "revenue") void trackIfFirstInvoice(invoice?.invoice_id);
      invalidateSalesQueries(queryClient);
      if (payload.invoice_type === "expense") completed("expense_added");
      else completed(payload.storefront_request_id != null ? "storefront_order_accepted" : "invoice_created", {
        invoiceId: invoice?.invoice_id,
      });
    },
  });
}
