"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getStorefront } from "@/api/payments-storefront";
import { useInventorySummary } from "@/features/inventory/use-inventory";

export function SellerWorklist({ manageShop = true }: { manageShop?: boolean }) {
  const stock = useInventorySummary();
  const shop = useQuery({
    queryKey: ["storefrontStatus"],
    queryFn: getStorefront,
    staleTime: 60_000,
    retry: false,
    enabled: manageShop,
  });
  const summary = stock.data;
  const stockFilter = summary?.out_of_stock_count ? "out" : summary?.low_stock_count ? "low" : "all";

  return (
    <section aria-labelledby="seller-work-title">
      <h2 id="seller-work-title" className="mb-3 text-lg font-bold text-brand-text">
        Keep the next sale moving
      </h2>
      <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
        <div className="rounded-xl border border-brand-border bg-white p-4">
          <h3 className="font-semibold text-brand-text">Stock &amp; catalogue</h3>
          {stock.isLoading ? <p role="status" className="mt-2 text-sm">Checking stock...</p>
            : stock.error || !summary ? (
              <div role="alert" className="mt-2 text-sm text-amber-900">
                Could not check stock. Availability is not confirmed.
                <button type="button" onClick={() => void stock.refetch()} className="min-h-11 px-2 font-semibold underline">
                  Retry stock
                </button>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-brand-textMuted">
                  {summary.total_products === 0 ? "Add products or services once, then reuse them on invoices."
                    : summary.out_of_stock_count > 0 ? `${summary.out_of_stock_count} out of stock. Review these items before taking another order.`
                    : summary.low_stock_count > 0 ? `${summary.low_stock_count} running low. Plan your next restock.`
                    : "No low-stock or out-of-stock items reported."}
                </p>
                <Link href={`/dashboard/inventory?stock=${stockFilter}`}
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-jadeText underline">
                  {stockFilter === "out" ? "Review out-of-stock items" : stockFilter === "low" ? "Review low stock" : "Open your catalogue"}
                </Link>
              </>
            )}
        </div>
        {manageShop && (shop.data?.enabled || shop.error) && <div className="rounded-xl border border-brand-border bg-white p-4">
          <h3 className="font-semibold text-brand-text">Your online shop</h3>
          {shop.error || !shop.data ? (
              <div role="alert" className="mt-2 text-sm text-amber-900">
                Could not check your storefront. Its status is not confirmed.
                <button type="button" onClick={() => void shop.refetch()} className="min-h-11 px-2 font-semibold underline">
                  Retry storefront
                </button>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-brand-textMuted">
                  Preview · Full rollout planned for January 2027.
                </p>
                <Link href="/dashboard/storefront"
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-jadeText underline">
                  Manage and share your shop
                </Link>
              </>
            )}
        </div>}
      </div>
    </section>
  );
}
