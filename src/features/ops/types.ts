/** Mirrors the `/ops` API (production board, cash on delivery, settlement, merchants). Money is a decimal string. */

export type BoardStage = "todo" | "in_progress" | "ready" | "done";
export type DueBucket = "overdue" | "today" | "tomorrow" | "this_week" | "later" | "no_date";
export type BoardPayment = "paid" | "deposit_paid" | "part_paid" | "unpaid" | "not_invoiced" | "merchant";

export interface BoardPerson {
  id: number;
  name: string;
  role: string;
}

export interface BoardMember {
  name: string;
  option: string | null;
  quantity: number;
  status: string;
}

export interface BoardItem {
  key: string;
  kind: "order" | "group";
  id: number;
  title: string;
  summary: string;
  amount: string | null;
  source: string;
  fulfilment_method: string | null;
  status_label: string;
  due_at: string | null;
  days_left: number | null;
  due_bucket: DueBucket;
  stage: BoardStage;
  at_risk: boolean;
  overdue: boolean;
  payment: BoardPayment;
  cod: boolean;
  moves: BoardStage[];
  blocked_reason: string | null;
  assignee: BoardPerson | null;
  members: { joined: number; paid: number; quantity: number; list: BoardMember[] } | null;
  /** Every sale goes through a SuoOps invoice: "order" still needs one, "merchant_fee" needs the merchant billed. */
  invoice_needed: "order" | "merchant_fee" | null;
  merchant_id: number | null;
}

export interface OpsSettings {
  at_risk_days: number;
  digest_enabled: boolean;
  delivery_code_default: boolean;
}

export interface Board {
  today: string;
  settings: OpsSettings;
  items: BoardItem[];
  counts: Record<DueBucket, number>;
  at_risk: number;
  people: BoardPerson[];
}

export interface CashCollected {
  amount: string;
  method: "cash" | "transfer";
  at: string;
  rider_name: string | null;
  recorded_payment: string | null;
}

export interface DeliveryCash {
  cod_amount: string | null;
  code_required: boolean;
  code_locked: boolean;
  code_sent_at?: string | null;
  code_verified?: boolean;
  collected: CashCollected | null;
  delivery_fee: string | null;
  variance: string | null;
}

export interface Delivery extends DeliveryCash {
  id: number;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  needed_by: string | null;
  stage: string;
  rider_name: string | null;
  rider_phone: string | null;
  rider_url: string | null;
  merchant: { id: number; name: string } | null;
  balance_due: string | null;
  /** The invoice the receiver pays; "awaiting_confirmation" once the rider confirmed the cash. */
  invoice_id: string | null;
  invoice_status: string | null;
  /** SuoOps fee for the balance invoice that turning on COD would create and send. */
  balance_invoice_fee: string | null;
  amount: string;
  is_merchant_job: boolean;
  /** Merchant jobs: the merchant invoice that billed this delivery's fee (null until billed). */
  fee_invoice_id?: string | null;
  /** Merchant jobs: why it can't go out for delivery yet (fee not invoiced, or receiver not invoiced). */
  dispatch_blocked?: string | null;
}

export interface SetCodResult extends DeliveryCash {
  code_sent_via: string | null;
  balance_invoice_sent: string | null;
  balance_invoice_fee: string | null;
  /** Merchant jobs: the invoice for the COD amount sent to the receiver (null if one already existed). */
  receiver_invoice_sent?: string | null;
  receiver_invoice_fee?: string | null;
}

export type SettlementFlag = "short" | "over" | "cash_with_rider" | "handed_over_more" | "not_delivered";

export interface RiderSettlement {
  rider_key: string;
  rider_name: string | null;
  rider_phone: string | null;
  jobs: number;
  delivered: number;
  waiting: number;
  expected: string;
  expected_delivered: string;
  collected_cash: string;
  collected_transfer: string;
  collected: string;
  short: string;
  over: string;
  handed_over: string;
  to_hand_over: string;
  flags: SettlementFlag[];
  settled: boolean;
  items: { request_id: number; customer_name: string | null; merchant: string | null; expected: string;
    collected: string | null; method: string | null }[];
  handovers: { id: number; amount: string; method: string; note: string | null; created_at: string | null }[];
}

export interface Settlement {
  date: string;
  riders: RiderSettlement[];
  totals: Record<"expected" | "collected_cash" | "collected_transfer" | "short" | "over" | "handed_over" | "to_hand_over", string>;
  flagged: number;
}

export interface Merchant {
  id: number;
  customer_id: number;
  name: string;
  phone: string | null;
  email: string | null;
  pickup_address: string | null;
  default_fee: string | null;
  auto_invoice: boolean;
}

export interface MerchantInvoice {
  invoice_id: string;
  amount: string;
  deliveries: number;
  remaining: number;
  period: string;
  pay_url: string;
  sent_to: string[];
  suoops_fee: string;
}

export interface StatementItem {
  request_id: number;
  date: string;
  receiver: string | null;
  receiver_phone: string | null;
  address: string | null;
  status: string;
  delivered: boolean;
  rider_name: string | null;
  cod_amount: string | null;
  collected: string | null;
  method: string | null;
  fee: string;
  fee_charged: string;
  fee_invoice_id: string | null;
}

export interface Statement {
  merchant: Merchant;
  start: string;
  end: string;
  items: StatementItem[];
  totals: { deliveries: number; delivered: number; cod_expected: string; cod_collected: string; fees: string;
    net_to_remit: string; fees_not_invoiced: string; deliveries_not_invoiced: number; invoice_fee: string | null };
}

export interface BulkRow {
  line: number;
  address: string;
  phone: string;
  name: string | null;
  cod_amount: string | null;
  fee: string | null;
  notes: string | null;
}

export interface BulkResult {
  rows: BulkRow[];
  errors: { line: number; error: string }[];
  created: number[];
  /** Receiver invoices sent for cash-on-delivery rows; failed ones stay blocked from dispatch. */
  receiver_invoices?: number;
  receiver_invoice_errors?: { request_id: number; error: string }[];
}
