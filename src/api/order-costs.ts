import { apiClient } from "./client";

/** A sale/order (revenue invoice) an expense can be linked to. */
export interface LinkCandidate {
  invoice_id: string;
  display_number: string;
  customer_name: string | null;
  amount: string;
  status: string;
  created_at: string | null;
}

export interface OrderCost {
  id: number;
  amount: string;
  category: string;
  description: string | null;
  merchant: string | null;
  expense_date: string;
  is_draft?: boolean;
  linked_invoice_id: string | null;
}

export interface OrderProfit {
  invoice_id: string;
  order_id: number | null;
  /** Deposit orders: both the deposit and balance invoices. */
  invoice_ids: string[];
  revenue: string;
  costs_total: string;
  profit: string;
  costs: OrderCost[];
}

export interface NewOrderCost {
  amount: number;
  expense_date: string;
  category: string;
  description?: string;
  merchant?: string;
}

export async function searchLinkCandidates(q: string): Promise<LinkCandidate[]> {
  return (await apiClient.get<LinkCandidate[]>("/order-costs/candidates", { params: q ? { q } : {} })).data;
}

export async function getOrderProfit(invoiceId: string): Promise<OrderProfit> {
  return (await apiClient.get<OrderProfit>(`/order-costs/${encodeURIComponent(invoiceId)}`)).data;
}

export async function addOrderCost(invoiceId: string, body: NewOrderCost): Promise<OrderProfit> {
  return (await apiClient.post<OrderProfit>(`/order-costs/${encodeURIComponent(invoiceId)}`, body)).data;
}

/** Link (or with ``null`` unlink) an existing expense to a sale/order. */
export async function linkExpense(expenseId: number, invoiceId: string | null) {
  return (await apiClient.put(`/expenses/${expenseId}`, { linked_invoice_id: invoiceId })).data;
}
