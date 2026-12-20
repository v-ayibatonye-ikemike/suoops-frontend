"use client";

import { useQuery } from "@tanstack/react-query";
import { getTopCustomers, type TopCustomer } from "@/api/storefront-requests";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";

function storeMessage(customer: TopCustomer, link: string) {
  return `Hi ${customer.name}, thank you for buying from us. You can see what's available and order again here: ${link}`;
}

export function TopCustomers() {
  const drawer = useNewInvoiceDrawer();
  const top = useQuery({ queryKey: ["storefront-top-customers"], queryFn: getTopCustomers, retry: false });
  if (top.isError) {
    return <p role="alert" className="text-sm">Could not load top customers. <button className="underline" onClick={() => void top.refetch()}>Retry</button></p>;
  }
  if (!top.data?.customers.length) return null;
  const link = top.data.store_link;
  return <section aria-labelledby="top-customers-title" className="space-y-3 rounded-2xl border bg-white p-4 text-sm">
    <h2 id="top-customers-title" className="text-lg font-bold">Top customers</h2>
    <p className="text-slate-600">Your best buyers from the last {top.data.days} days. Invite them back before they drift away.</p>
    <ol className="divide-y">
      {top.data.customers.map((customer, index) => {
        const digits = customer.phone?.replace(/\D/g, "");
        return <li key={`${customer.name}-${index}`} className="space-y-1 py-3">
          <p className="font-semibold">{customer.name} · ₦{Number(customer.total).toLocaleString("en-NG")}</p>
          <p className="text-slate-600">
            {customer.orders} paid order{customer.orders === 1 ? "" : "s"}
            {customer.last_paid_at && ` · last paid ${new Date(customer.last_paid_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}`}
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="min-h-11 rounded-xl border border-slate-300 px-3 font-medium"
              onClick={() => drawer.openDraft({
                customer_name: customer.name, customer_phone: customer.phone, customer_email: customer.email,
                currency: "NGN", lines: [],
              })}>New invoice</button>
            {digits && link && <a className="min-h-11 content-center underline" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/${digits}?text=${encodeURIComponent(storeMessage(customer, link))}`}>Send store link on WhatsApp</a>}
          </div>
        </li>;
      })}
    </ol>
  </section>;
}
