/**
 * Centralized pricing configuration — single source of truth.
 *
 * BILLING MODEL v2 (commission-based, no plans):
 * - One free tier. All features are free for everyone.
 * - Fees as low as 0.5%:
 *   • Manual invoices: 0.5% (min ₦50), capped at ₦400 for invoices under
 *     ₦1 million; caps rise to ₦500 from ₦1 million, ₦1,000 from ₦5 million
 *     and ₦2,000 from ₦10 million, including each exact threshold.
 *   • Storefront orders: 3% commission when the customer pays online,
 *     capped at ₦2,000 below ₦1 million, then ₦2,000 per ₦500,000 band.
 * - Wallet top-ups replace "packs": ₦1,250 / ₦5,000 / ₦20,000.
 *
 * Keep in sync with backend app/utils/feature_gate.py
 * (MANUAL_FEE_PERCENT, MANUAL_MIN_FEE_KOBO, STOREFRONT_FEE_PERCENT, WALLET_TOPUP_TIERS).
 */

/** Manual-invoice (wallet) commission (percent). */
export const MANUAL_FEE_PERCENT = 0.5;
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
/** Fee ceiling (₦) below the first manual cap threshold. */
export const MANUAL_INVOICE_MAX_FEE = 400;
export const MANUAL_FEE_CAP_TIERS = [
  { threshold: HIGH_VALUE_NAIRA, cap: 500 },
  { threshold: 5_000_000, cap: 1000 },
  { threshold: 10_000_000, cap: 2000 },
] as const;
/** Transaction value (₦) per fee-cap tier (storefront default). */
export const FEE_CAP_TIER_NAIRA = 500_000;
/** Wallet top-up amounts (₦) sold to fund manual invoicing. */
export const WALLET_TOPUP_TIERS = [1250, 5000, 20000] as const;

// ── Human-readable fee copy — SINGLE SOURCE OF TRUTH ───────────────────────
// Built from the numbers above so the wording can never drift from the actual
// rates. Every screen that describes fees (the Billing card in Settings, the
// wallet top-up page, etc.) MUST use these instead of re-typing the copy.
export const MANUAL_FEE_CAP_DESCRIPTION = [
  `capped at ₦${MANUAL_INVOICE_MAX_FEE} below ₦${MANUAL_FEE_CAP_TIERS[0].threshold.toLocaleString("en-NG")}`,
  ...MANUAL_FEE_CAP_TIERS.map(
    ({ threshold, cap }) =>
      `₦${cap.toLocaleString("en-NG")} from ₦${threshold.toLocaleString("en-NG")}`,
  ),
].join("; ");

/** Short headline, e.g. "No subscription · fees from 0.5%". */
export const FEE_HEADLINE = `No subscription · fees from ${MANUAL_FEE_PERCENT}%`;

/** Ultra-short headline, e.g. "Fees as low as 0.5%". */
export const FEE_TAGLINE_SHORT = `Fees as low as ${MANUAL_FEE_PERCENT}%`;

/** One-line "who pays what" summary for the billing card. */
export const FEE_SUMMARY_SHORT = `Manual invoices: ${MANUAL_FEE_PERCENT}% at creation. Online invoices: ${ONLINE_INVOICE_PERCENT}% on payment, capped at ${ONLINE_CAP_DESCRIPTION}. Shop orders: customers pay ${STOREFRONT_FEE_PERCENT}%.`;

/** Wallet card subtitle. */
export const WALLET_FEE_TAGLINE = `Funds manual invoices (${MANUAL_FEE_PERCENT}%, min ₦${MANUAL_INVOICE_MIN_FEE}, ${MANUAL_FEE_CAP_DESCRIPTION}, charged at creation)`;

/** Full explainer for the top-up page header. */
export const FEE_EXPLAINER = `${FEE_SUMMARY_SHORT} Your wallet covers manual invoices and Quick Sale only (minimum ₦${MANUAL_INVOICE_MIN_FEE}; ${MANUAL_FEE_CAP_DESCRIPTION}).`;

/** Fine print for the top-up summary. */
export const WALLET_FEE_FINEPRINT = `Each invoice takes a small ${MANUAL_FEE_PERCENT}% fee from your wallet — minimum ₦${MANUAL_INVOICE_MIN_FEE}; ${MANUAL_FEE_CAP_DESCRIPTION}. A ₦100,000 invoice costs ₦${MANUAL_INVOICE_MAX_FEE}; a ₦1,140,000 invoice costs ₦${MANUAL_FEE_CAP_TIERS[0].cap}.`;

/** Fee (₦) charged from the wallet for a manual invoice of `amount` (₦). */
export function manualInvoiceFee(amount: number): number {
  const feeKobo = Math.round(amount * MANUAL_FEE_PERCENT);
  let cap: number = MANUAL_INVOICE_MAX_FEE;
  for (const tier of MANUAL_FEE_CAP_TIERS) {
    if (amount >= tier.threshold) cap = tier.cap;
  }
  return Math.max(Math.min(feeKobo, cap * 100), MANUAL_INVOICE_MIN_FEE * 100) / 100;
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

/** Roughly how much invoicing a top-up covers, at the 0.5% manual rate. */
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

/** The single free tier. All features are included; you only pay 0.5% per invoice. */
export const FREE_PLAN: Plan = {
  id: "FREE",
  name: "Free",
  displayName: "Free",
  price: 0,
  priceDisplay: "₦0",
  invoicesDisplay: "Manual invoices 0.5% · Online invoices 1% on payment",
  icon: "🚀",
  description: "Everything included. You pay commission only when you transact.",
  features: [
    "All features included — no plans",
    `0.5% per manual invoice (min ₦100; ${MANUAL_FEE_CAP_DESCRIPTION}), from your wallet`,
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
