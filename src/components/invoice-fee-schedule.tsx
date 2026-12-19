import { INVOICE_TIERS, invoiceRates, formatPrice, MIN_PLATFORM_FEE } from "@/constants/pricing";

export function InvoiceFeeSchedule() {
  const flat = formatPrice(MIN_PLATFORM_FEE);
  return (
    <div className="space-y-3 text-sm">
      <p>
        Fees lock at creation and never change retroactively. We count your business’s revenue invoices
        already paid this calendar month (Lagos time), combining manual invoices, Quick Sale and online
        invoices. Storefront orders, refunds and payments under review don’t count.
      </p>
      <p>Each fee has a {flat} minimum. Online caps are shown below ₦1 million / from ₦1 million. Storefront and payment processing fees don’t change.</p>
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Invoice rates and caps by paid volume</caption>
        <thead>
          <tr><th>Paid</th><th>Manual / Quick Sale</th><th>Online</th></tr>
        </thead>
        <tbody>
          {INVOICE_TIERS.map(({ paid, manual, online }, index) => {
            const next = INVOICE_TIERS[index + 1];
            const rates = invoiceRates(paid);
            return (
              <tr key={paid} className="border-t">
                <th scope="row" className="whitespace-nowrap py-2 pr-2">{next ? `${paid}–${next.paid - 1}` : `${paid}+`}</th>
                <td>{manual ? `${manual / 100}% (${formatPrice(rates.manualCap)} cap)` : `${flat} flat`}</td>
                <td>{online ? `${online / 100}% (${formatPrice(rates.onlineCap)} / ${formatPrice(rates.onlineHighCap)})` : `${flat} flat`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
