"use client";

import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { searchLinkCandidates } from "@/api/order-costs";

const naira = (value: string | number) => `₦${Number(value).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

/** Optional "For which order/invoice?" picker with search; value is the public invoice id. */
export function OrderLinkPicker({ value, onChange }: { value: string | null; onChange: (invoiceId: string | null) => void }) {
  const id = useId();
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const candidates = useQuery({
    queryKey: ["order-link-candidates", debounced],
    queryFn: () => searchLinkCandidates(debounced),
    enabled: value === null,
    retry: false,
    staleTime: 30_000,
  });

  if (value) {
    const picked = candidates.data?.find((row) => row.invoice_id === value);
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>For order <strong>{picked?.display_number ?? value}</strong>{picked?.customer_name ? ` · ${picked.customer_name}` : ""}</span>
        <button type="button" className="min-h-11 font-semibold text-brand-teal underline" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={`${id}-search`} className="mb-1 block text-sm font-medium">For which order/invoice? (optional)</label>
      <input id={`${id}-search`} type="search" className="w-full rounded border px-3 py-2" value={term}
        onChange={(e) => setTerm(e.target.value)} placeholder="Search invoice number or customer" />
      {candidates.isError && <p role="alert" className="mt-1 text-sm text-red-800">Could not load your orders.</p>}
      {candidates.data && candidates.data.length > 0 && (
        <ul className="mt-2 max-h-48 divide-y overflow-y-auto rounded border" aria-label="Matching orders">
          {candidates.data.map((row) => (
            <li key={row.invoice_id}>
              <button type="button" onClick={() => onChange(row.invoice_id)}
                className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50">
                <span>{row.display_number}{row.customer_name ? ` · ${row.customer_name}` : ""}</span>
                <span className="text-gray-500">{naira(row.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {candidates.data?.length === 0 && debounced && <p className="mt-1 text-sm text-gray-500">No matching orders.</p>}
    </div>
  );
}
