import { invoiceRateLabels } from "@/constants/pricing";

const rates = invoiceRateLabels();

/** Every stay sale is billed on a normal SuoOps invoice, with the normal fee — no exemptions. */
export const STAY_INVOICE_FEE_NOTE =
  `Each invoice carries the usual SuoOps invoice fee (manual: ${rates.manual}; online: ${rates.online}). ` +
  "The fee isn't refunded if the invoice is later cancelled.";

export const PAID_VIA_LABEL = { cash: "Cash", transfer: "Bank transfer", pos: "POS" } as const;
