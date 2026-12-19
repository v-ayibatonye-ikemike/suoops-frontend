/**
 * Centralized pricing configuration — single source of truth.
 *
 * BILLING MODEL v2 (commission-based, no plans):
 * - One free tier. All features are free for everyone.
 * - Fees as low as 0.3%:
 *   • Manual invoices: 0.3%, with a ₦50 minimum and a flat ₦200 maximum.
 *   • Storefront orders: 3% commission when the customer pays online,
 *     capped at ₦2,000 below ₦1 million, then ₦2,000 per ₦500,000 band.
 * - Wallet top-ups replace "packs": ₦1,250 / ₦5,000 / ₦20,000.
 *
 * Keep in sync with backend app/utils/feature_gate.py
 * (MANUAL_FEE_PERCENT, MANUAL_MIN_FEE_KOBO, STOREFRONT_FEE_PERCENT, WALLET_TOPUP_TIERS).
 */

/** Manual-invoice (wallet) commission (percent). */
export const MANUAL_FEE_PERCENT = 0.3;
export const MIN_SALE_NAIRA = 100;
export const MIN_PLATFORM_FEE = 50;
export const ONLINE_INVOICE_PERCENT = 1;
export const HIGH_VALUE_NAIRA = 1_000_000;
export const ONLINE_INVOICE_CAP = 1000;
export const ONLINE_HIGH_VALUE_CAP = 2000;
export const ONLINE_CAP_DESCRIPTION = `₦${ONLINE_INVOICE_CAP.toLocaleString("en-NG")} below ₦1 million and ₦${ONLINE_HIGH_VALUE_CAP.toLocaleString("en-NG")} from ₦1 million`;
export function onlineInvoiceFeeKobo(principalKobo: number) {
  if (!Number.isSafeInteger(principalKobo) || principalKobo <= 0) throw new RangeError("Invalid invoice amount");
  const cap = principalKobo < HIGH_VALUE_NAIRA * 100 ? ONLINE_INVOICE_CAP : ONLINE_HIGH_VALUE_CAP;
  return Math.min(cap * 100, Math.max(MIN_PLATFORM_FEE * 100, Math.round(principalKobo * ONLINE_INVOICE_PERCENT / 100)));
}
/** Storefront commission. */
export const STOREFRONT_FEE_PERCENT = 3;
export const STOREFRONT_MIN_FEE = MIN_PLATFORM_FEE;
export const STOREFRONT_MAX_FEE = 2000;
/** Back-compat alias (headline rate historically referenced as 3%). */
export const PLATFORM_FEE_PERCENT = STOREFRONT_FEE_PERCENT;
/** Minimum fee (₦) charged per manual invoice. */
export const MANUAL_INVOICE_MIN_FEE = MIN_PLATFORM_FEE;
/** Flat fee ceiling (₦) for manual invoices and Quick Sale. */
export const MANUAL_INVOICE_MAX_FEE = 200;
/** Transaction value (₦) per fee-cap tier (storefront default). */
export const FEE_CAP_TIER_NAIRA = 500_000;
/** Wallet top-up amounts (₦) sold to fund manual invoicing. */
export const WALLET_TOPUP_TIERS = [1250, 5000, 20000] as const;

// ── Human-readable fee copy — SINGLE SOURCE OF TRUTH ───────────────────────
// Built from the numbers above so the wording can never drift from the actual
// rates. Every screen that describes fees (the Billing card in Settings, the
// wallet top-up page, etc.) MUST use these instead of re-typing the copy.
export const MANUAL_FEE_CAP_DESCRIPTION = `capped at ₦${MANUAL_INVOICE_MAX_FEE} per manual invoice`;

/** Short pricing headline. */
export const FEE_HEADLINE = `No subscription · fees from ${MANUAL_FEE_PERCENT}%`;

/** Ultra-short pricing headline. */
export const FEE_TAGLINE_SHORT = `Fees as low as ${MANUAL_FEE_PERCENT}%`;

/** One-line "who pays what" summary for the billing card. */
export const FEE_SUMMARY_SHORT = `Manual invoices: ${MANUAL_FEE_PERCENT}% at creation. Online invoices: ${ONLINE_INVOICE_PERCENT}% on payment, capped at ${ONLINE_CAP_DESCRIPTION}. Shop orders: customers pay ${STOREFRONT_FEE_PERCENT}%.`;

/** Wallet card subtitle. */
export const WALLET_FEE_TAGLINE = `Funds manual invoices (${MANUAL_FEE_PERCENT}%, min ₦${MANUAL_INVOICE_MIN_FEE}, ${MANUAL_FEE_CAP_DESCRIPTION}, charged at creation)`;

/** Full explainer for the top-up page header. */
export const FEE_EXPLAINER = `${FEE_SUMMARY_SHORT} Your wallet covers manual invoices and Quick Sale only (minimum ₦${MANUAL_INVOICE_MIN_FEE}; ${MANUAL_FEE_CAP_DESCRIPTION}).`;

/** Fine print for the top-up summary. */
export const WALLET_FEE_FINEPRINT = `Each manual invoice takes a ${MANUAL_FEE_PERCENT}% fee from your wallet — minimum ₦${MANUAL_INVOICE_MIN_FEE}; ${MANUAL_FEE_CAP_DESCRIPTION}. For example, a ₦100,000 invoice costs ₦${manualInvoiceFee(100_000)}.`;

/** Fee (₦) charged from the wallet for a manual invoice of `amount` (₦). */
export function manualInvoiceFee(amount: number): number {
  // Use integer kobo and basis points so half-kobo rounding matches the backend.
  const feeKobo = Math.round((Math.round(amount * 100) * Math.round(MANUAL_FEE_PERCENT * 100)) / 10_000);
  return Math.max(Math.min(feeKobo, MANUAL_INVOICE_MAX_FEE * 100), MANUAL_INVOICE_MIN_FEE * 100) / 100;
}

/**
 * Storefront service fee (₦) the BUYER pays on top of the goods, for a goods
 * subtotal of `amount` (₦): 3%, min ₦50, higher caps from ₦1 million.
 * Mirrors backend app/utils/feature_gate.py `platform_fee_kobo(channel="storefront")`.
 */
export function storefrontFee(amount: number): number {
  if (amount <= 0) return 0;
  const feeKobo = Math.round(amount * STOREFRONT_FEE_PERCENT); // amount(₦) * 3 = kobo
  const floorKobo = STOREFRONT_MIN_FEE * 100;
  const subtotalKobo = Math.round(amount * 100);
  const bands = subtotalKobo < HIGH_VALUE_NAIRA * 100 ? 1 : Math.ceil(subtotalKobo / (FEE_CAP_TIER_NAIRA * 100));
  const capKobo = STOREFRONT_MAX_FEE * 100 * bands;
  return Math.min(Math.max(feeKobo, floorKobo), capKobo) / 100;
}

/** Convert a kobo wallet balance to whole Naira. */
export function walletNaira(kobo: number | null | undefined): number {
  return Math.floor((kobo ?? 0) / 100);
}

/** Roughly how much invoicing a top-up covers, at the manual percentage rate. */
export function topupCoverage(amount: number): number {
  return Math.round((amount / MANUAL_FEE_PERCENT) * 100);
}

export type PlanTier = "FREE";

export interface Plan {
  id: PlanTier;
  name: string;
  displayName: string;
  price: number;
  priceDisplay: string;
  invoicesDisplay: string;
  features: string[];
  icon?: string;
  description?: string;
}

/** The single free tier. All features are included. */
export const FREE_PLAN: Plan = {
  id: "FREE",
  name: "Free",
  displayName: "Free",
  price: 0,
  priceDisplay: "₦0",
  invoicesDisplay: `Manual invoices ${MANUAL_FEE_PERCENT}% · Online invoices ${ONLINE_INVOICE_PERCENT}% on payment`,
  icon: "🚀",
  description: "Everything included. You pay commission only when you transact.",
  features: [
    "All features included — no plans",
    `${MANUAL_FEE_PERCENT}% per manual invoice (min ₦${MANUAL_INVOICE_MIN_FEE}; ${MANUAL_FEE_CAP_DESCRIPTION}), from your wallet`,
    `Online invoices: 1% on payment (minimum ₦50), capped at ${ONLINE_CAP_DESCRIPTION}`,
    "Buyer-protected storefront with courier delivery",
    "Storefront: 3% only when the customer pays",
    "Custom branding, inventory, team & voice",
    "Tax reports, insights & daily summary",
    "WhatsApp & Email delivery, PDF & QR",
  ],
};

/** Get display price with currency. */
export function formatPrice(price: number): string {
  return `₦${price.toLocaleString()}`;
}
