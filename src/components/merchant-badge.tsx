import { BadgeCheck } from "lucide-react";

export type MerchantTier = "basic" | "identity" | "business";

export function badgeLabel(tier?: MerchantTier, legacyBusiness?: boolean) {
  if (tier === "identity") return "Verified Seller";
  if (tier === "business" || (tier === undefined && legacyBusiness === true)) return "Verified Business";
  return null;
}

export function MerchantBadge({ tier, legacyBusiness, compact = false }: {
  tier?: MerchantTier;
  legacyBusiness?: boolean;
  compact?: boolean;
}) {
  const label = badgeLabel(tier, legacyBusiness);
  if (!label) return null;
  const personal = tier === "identity";
  const description = personal
    ? "SuoOps verified this seller’s identity and payout account."
    : "SuoOps verified this business’s registration, representative and payout account.";
  return (
    <span title={description} className={`inline-flex items-center gap-1 rounded-full text-xs font-semibold ${
      personal ? "bg-blue-50 text-blue-900" : "bg-emerald-50 text-emerald-900"
    } ${compact ? "absolute right-0 top-11 p-0.5" : "px-2 py-1"}`}>
      <BadgeCheck aria-hidden className={compact ? "h-5 w-5" : "h-4 w-4"} />
      <span className={compact ? "sr-only" : undefined}>{label}</span>
      <span className="sr-only">{description}</span>
    </span>
  );
}
