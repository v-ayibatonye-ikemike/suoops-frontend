// Keep bookmarked settings fragments working without mounting a second workspace.
export function settingsDestination(hash: string) {
  switch (hash) {
    case "storefront": return "/dashboard/storefront";
    case "storefront-details": case "delivery": case "visibility":
      return `/dashboard/storefront#${hash}`;
    case "wallet": case "subscription": case "billing":
      return "/dashboard/billing/purchase";
  }
}

export function settingsOwner(hash: string) {
  switch (hash) {
    case "business": case "business-name": case "business-profile": case "logo": case "team":
      return "/dashboard/business";
    case "online-payments": case "bank": case "bank-details": case "verification": case "merchant-verification":
      return "/dashboard/settings#online-payments";
    default:
      return "/dashboard/settings";
  }
}
