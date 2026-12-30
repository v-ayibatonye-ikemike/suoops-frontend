export interface DirectoryStore {
  slug: string;
  business_name: string | null;
  merchant_verified?: boolean;
  merchant_tier?: "basic" | "identity" | "business";
  logo_url: string | null;
  description: string | null;
  location?: string | null;
  matched_products?: string[];
}

export interface StoreDirectoryResult {
  page: number;
  page_size: number;
  total: number;
  stores: DirectoryStore[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStore(value: unknown): value is DirectoryStore {
  if (!isRecord(value)) return false;
  return typeof value.slug === "string" && value.slug.length > 0
    && (value.business_name === null || typeof value.business_name === "string")
    && (value.merchant_verified === undefined || typeof value.merchant_verified === "boolean")
    && (value.merchant_tier === undefined || value.merchant_tier === "basic"
      || value.merchant_tier === "identity" || value.merchant_tier === "business")
    && (value.logo_url === null || typeof value.logo_url === "string")
    && (value.description === null || typeof value.description === "string")
    && (value.location == null || typeof value.location === "string")
    && (value.matched_products === undefined
      || (Array.isArray(value.matched_products) && value.matched_products.every((name) => typeof name === "string")));
}

export function directoryPage(value: string | null | undefined): number {
  if (!value) return 1;
  const page = Number(value);
  if (Number.isSafeInteger(page) && page >= 1) return page;
  console.warn("Invalid shop directory page; showing page 1.");
  return 1;
}

export async function fetchStoreDirectory(
  apiBaseUrl: string,
  query: string,
  page: number,
  signal?: AbortSignal,
  /** Cache the response for this many seconds instead of fetching fresh (server only). */
  revalidateSeconds?: number,
): Promise<StoreDirectoryResult> {
  const url = new URL(`${apiBaseUrl}/public/stores`);
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", "12");
  if (query.trim()) url.searchParams.set("q", query.trim());
  const cache: RequestInit = revalidateSeconds ? { next: { revalidate: revalidateSeconds } } as RequestInit : { cache: "no-store" };
  const response = await fetch(url.toString(), { ...cache, signal });
  if (!response.ok) throw new Error(`Shop directory returned HTTP ${response.status}.`);
  const data: unknown = await response.json();
  if (!isRecord(data)
    || !Number.isSafeInteger(data.page) || Number(data.page) < 1
    || !Number.isSafeInteger(data.page_size) || Number(data.page_size) < 1
    || !Number.isSafeInteger(data.total) || Number(data.total) < 0
    || !Array.isArray(data.stores) || !data.stores.every(isStore)) {
    throw new Error("Shop directory returned an invalid response.");
  }
  return { page: Number(data.page), page_size: Number(data.page_size), total: Number(data.total), stores: data.stores };
}
