import Link from "next/link";

import { getConfig } from "@/lib/config";
import { fetchStoreDirectory, type StoreDirectoryResult } from "@/features/storefront/store-directory-api";

const SHOWN = 6;
const REVALIDATE_SECONDS = 3600;

export async function loadLiveStores(): Promise<StoreDirectoryResult | null> {
  try {
    return await fetchStoreDirectory(getConfig().apiBaseUrl, "", 1, undefined, REVALIDATE_SECONDS);
  } catch (error: unknown) {
    console.warn("Homepage live stores unavailable", error);
    return null;
  }
}

/** Real stores from the public directory. Renders nothing if there are none or the request fails. */
export function LiveStores({ data }: { data: StoreDirectoryResult | null }) {
  const stores = data?.stores.slice(0, SHOWN) ?? [];
  if (!data || stores.length === 0) return null;
  return (
    <section aria-labelledby="live-stores-title" className="bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="live-stores-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">Real stores on SuoOps</h2>
        {data.total > stores.length && (
          <p className="mt-2 text-lg text-brand-charcoal/80">
            {data.total.toLocaleString("en-NG")} businesses share a SuoOps store link. Here are a few.
          </p>
        )}
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => {
            const name = store.business_name || store.slug;
            return (
              <li key={store.slug}>
                <Link
                  href={`/store/${encodeURIComponent(store.slug)}`}
                  className="flex h-full items-start gap-3 rounded-xl border border-brand-teal/15 bg-white p-4 transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
                >
                  {store.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={store.logo_url} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-xl bg-brand-mint object-contain" />
                  ) : (
                    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-evergreen font-bold text-white">
                      {name[0]?.toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block font-semibold text-brand-evergreen">{name}</span>
                    {store.location && <span className="block text-sm text-brand-charcoal/60">{store.location}</span>}
                    {store.description && <span className="mt-1 line-clamp-2 block text-sm text-brand-charcoal/80">{store.description}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
