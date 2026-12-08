import { apiClient } from "@/api/client";

export type PriceBasis = "total" | "each";
export type InterpretedInvoice = {
  draft: {
    customer_name: string | null;
    customer_phone: string | null;
    customer_email: string | null;
    currency: "NGN" | "USD";
    due_date: string | null;
    lines: {
      description: string | null;
      quantity: number;
      unit_price: string | null;
      line_total: string | null;
    }[];
    total: string | null;
  };
  ambiguities: {
    line_index: number;
    description: string;
    quantity: number;
    stated_amount: string;
    options: {
      basis: PriceBasis;
      unit_price: string | null;
      line_total: string | null;
      unavailable_reason: string | null;
    }[];
  }[];
  missing_fields: string[];
  guidance: string[];
};

export async function interpretInvoice(
  text: string,
  currency: "NGN" | "USD",
  choices: Record<string, PriceBasis>,
): Promise<InterpretedInvoice> {
  const { data } = await apiClient.post<InterpretedInvoice>("/invoices/interpret", {
    text,
    currency,
    choices,
  });
  return data;
}
