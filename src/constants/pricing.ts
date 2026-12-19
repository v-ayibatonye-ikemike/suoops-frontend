export const MIN_SALE_NAIRA = 100;
export const MIN_PLATFORM_FEE = 50;
export const HIGH_VALUE_NAIRA = 1_000_000;

// Integer basis points; zero means the flat minimum, not a waived fee.
export const INVOICE_TIERS = [
  { paid: 0, manual: 20, online: 100 },
  { paid: 15, manual: 10, online: 75 },
  { paid: 30, manual: 0, online: 60 },
  { paid: 45, manual: 0, online: 45 },
  { paid: 60, manual: 0, online: 30 },
  { paid: 75, manual: 0, online: 15 },
  { paid: 90, manual: 0, online: 0 },
] as const;

export function invoiceRates(paid = 0) {
  const { manual, online } = INVOICE_TIERS.findLast(tier => paid >= tier.paid) ?? INVOICE_TIERS[0];
  // Caps equal the percentage charge on ₦100,000 (₦200,000 for high-value online invoices).
  return {
    manual, online,
    manualCap: manual * 10,
    onlineCap: online * 10,
    onlineHighCap: online * 20,
  };
}

const startingRates = invoiceRates();
export const MANUAL_FEE_PERCENT = startingRates.manual / 100;
export const ONLINE_INVOICE_PERCENT = startingRates.online / 100;
export const ONLINE_INVOICE_CAP = startingRates.onlineCap;
export const ONLINE_HIGH_VALUE_CAP = startingRates.onlineHighCap;
export const ONLINE_CAP_DESCRIPTION = `${formatPrice(ONLINE_INVOICE_CAP)} below ₦1 million and ${formatPrice(ONLINE_HIGH_VALUE_CAP)} from ₦1 million`;

export function invoiceRateLabels(paid = 0) {
  const rates = invoiceRates(paid);
  const flat = `₦${MIN_PLATFORM_FEE} flat`;
  return {
    manual: rates.manual ? `${rates.manual / 100}%, minimum ₦${MIN_PLATFORM_FEE}; capped at ₦${rates.manualCap}` : flat,
    online: rates.online ? `${rates.online / 100}%, minimum ₦${MIN_PLATFORM_FEE}, capped at ${formatPrice(rates.onlineCap)} below ₦1 million and ${formatPrice(rates.onlineHighCap)} from ₦1 million` : flat,
  };
}

function invoiceFeeKobo(principalKobo: number, basisPoints: number, capNaira: number) {
  return Math.max(MIN_PLATFORM_FEE * 100, Math.min(capNaira * 100, Math.round(principalKobo * basisPoints / 10_000)));
}

export function onlineInvoiceFeeKobo(principalKobo: number, paid = 0) {
  if (!Number.isSafeInteger(principalKobo) || principalKobo <= 0) throw new RangeError("Invalid invoice amount");
  const rates = invoiceRates(paid);
  return invoiceFeeKobo(principalKobo, rates.online, principalKobo < HIGH_VALUE_NAIRA * 100 ? rates.onlineCap : rates.onlineHighCap);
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
export const MANUAL_INVOICE_MAX_FEE = startingRates.manualCap;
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
export const FEE_HEADLINE = "How paid invoices lower your fees";

/** Ultra-short pricing headline. */
export const FEE_TAGLINE_SHORT = "Invoice fees drop with paid volume";

/** One-line "who pays what" summary for the billing card. */
export const FEE_SUMMARY_SHORT = `Manual invoices and Quick Sale start at ${MANUAL_FEE_PERCENT}% from your wallet at creation. Online invoices start at ${ONLINE_INVOICE_PERCENT}% on payment. Fees fall with monthly paid volume, down to ₦${MIN_PLATFORM_FEE} flat. Shop customers still pay ${STOREFRONT_FEE_PERCENT}%.`;

/** Wallet card subtitle. */
export const WALLET_FEE_TAGLINE = "Funds manual invoices and Quick Sale at creation.";

/** Full explainer for the top-up page header. */
export const FEE_EXPLAINER = `Starting rates: manual invoices and Quick Sale (${invoiceRateLabels().manual}) at creation; online invoices (${invoiceRateLabels().online}) on payment.`;

/** Fee (₦) charged from the wallet for a manual invoice of `amount` (₦). */
export function manualInvoiceFee(amount: number, paid = 0): number {
  const rates = invoiceRates(paid);
  return invoiceFeeKobo(Math.round(amount * 100), rates.manual, rates.manualCap) / 100;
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
  invoicesDisplay: FEE_TAGLINE_SHORT,
  icon: "🚀",
  description: "Everything included. You pay commission only when you transact.",
  features: [
    "All features included — no plans",
    FEE_SUMMARY_SHORT,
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
