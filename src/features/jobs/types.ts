/** Mirrors the backend `/jobs`, `/quotes` and `/public/{jobs,quotes}` payloads (app/api/routes_jobs.py). */

export type JobStatus =
  | "received"
  | "diagnosing"
  | "awaiting_approval"
  | "in_progress"
  | "ready"
  | "collected"
  | "cancelled";

export type QuoteStatus = "draft" | "sent" | "approved" | "declined" | "invoiced" | "cancelled" | "expired";
export type LineKind = "parts" | "labour" | "other";

export interface Identifier {
  name: string;
  value: string;
}

export interface JobSummary {
  id: number;
  tag: string;
  tag_number: number;
  customer_name: string;
  customer_phone: string | null;
  item_type: string;
  item_description: string;
  item_count: number | null;
  identifiers: Identifier[];
  status: JobStatus;
  status_label: string;
  promised_date: string | null;
  overdue: boolean;
  assigned_user_id: number | null;
  created_at: string | null;
  status_changed_at: string | null;
}

export interface JobEvent {
  status: JobStatus;
  from_status: JobStatus | null;
  label: string;
  note: string | null;
  by: string | null;
  at: string | null;
}

export interface QuoteSummary {
  id: number;
  number: string;
  job_id: number | null;
  customer_name: string;
  title: string | null;
  total: string;
  status: QuoteStatus;
  valid_until: string | null;
  created_at: string | null;
  decided_at: string | null;
  invoice_id: string | null;
}

/** SuoOps fee on an invoice. Every invoice pays it, including ₦0 work; cancelling never refunds it. */
export interface InvoiceFee {
  kobo: number;
  naira: string;
  paid_from: "wallet" | "online_payment";
  note?: string;
}

export interface JobInvoice {
  invoice_id: string;
  amount: string;
  status: string;
  paid: boolean;
  quote_id: number;
  fee: InvoiceFee;
}

export interface InvoiceContact {
  customer_phone?: string;
  customer_email?: string;
}

export interface JobDetail extends JobSummary {
  customer_email: string | null;
  complaint: string | null;
  condition_notes: string | null;
  assigned_name: string | null;
  public_url: string;
  ready_notified_at: string | null;
  next_statuses: JobStatus[];
  history: JobEvent[];
  photo_ids: number[];
  quotes: QuoteSummary[];
  customer_notes: { name: string; value: string }[] | null;
  customer_previous_jobs: number;
  /** Linked invoice; Ready and Collected need one. */
  invoice: JobInvoice | null;
  /** Approved quote not yet invoiced. */
  approved_quote_id: number | null;
  /** Only on status changes: set when collected with an unpaid invoice. */
  warning?: string | null;
}

export interface JobList {
  items: JobSummary[];
  total: number;
  counts: Record<JobStatus, number>;
}

export interface JobInput {
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  item_type: string;
  item_description: string;
  item_count?: number | null;
  identifiers: Identifier[];
  complaint?: string | null;
  condition_notes?: string | null;
  promised_date?: string | null;
  assigned_user_id?: number | null;
}

export interface QuoteLine {
  description: string;
  kind: LineKind;
  quantity: number;
  unit_price: string;
  customer_supplied: boolean;
}

export interface QuoteDetail extends QuoteSummary {
  customer_phone: string | null;
  customer_email: string | null;
  lines: QuoteLine[];
  totals: Record<LineKind, string>;
  notes: string | null;
  sent_at: string | null;
  decided_by: "customer" | "business" | null;
  decision_note: string | null;
  public_url: string;
  job: { id: number; tag: string; status: JobStatus } | null;
  storefront_request_id: number | null;
  share_text?: string;
}

export interface QuoteInput {
  job_id?: number | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  title?: string | null;
  lines: QuoteLine[];
  notes?: string | null;
  valid_until?: string | null;
}

export interface StaffMember {
  user_id: number;
  name: string;
}

export interface PublicStore {
  name: string | null;
  logo_url: string | null;
  whatsapp_url: string | null;
}

export interface PublicJob {
  store: PublicStore;
  tag: string;
  item_type: string;
  item_description: string;
  item_count: number | null;
  status: JobStatus;
  status_label: string;
  steps: { key: string; label: string; done: boolean }[];
  promised_date: string | null;
  received_at: string | null;
  updated_at: string | null;
  history: { status: JobStatus; label: string; at: string | null }[];
  quote_url: string | null;
}

export interface PublicQuote {
  store: PublicStore;
  number: string;
  title: string | null;
  customer_first_name: string | null;
  lines: (QuoteLine & { amount: string })[];
  totals: Record<LineKind, string>;
  total: string;
  notes: string | null;
  valid_until: string | null;
  status: QuoteStatus;
  decided_at: string | null;
  can_decide: boolean;
  created_at: string | null;
  job_tag: string | null;
}
