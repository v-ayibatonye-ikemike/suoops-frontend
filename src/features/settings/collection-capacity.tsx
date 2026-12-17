import { useQuery } from "@tanstack/react-query";
import { getMerchantVerification, type MerchantVerificationStatus } from "@/api/merchant-verification";

const currency = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" });
const money = (kobo: number) => currency.format(kobo / 100);

export function CollectionCapacity({ data, amount = 0 }: {
  data: MerchantVerificationStatus;
  amount?: number;
}) {
  const { remaining_collection_kobo: remaining, order_limit_naira: order, held_limit_naira: held } = data;
  if (order == null || held == null) return <p>Provider and risk checks apply at checkout.</p>;
  const orderKobo = order * 100;
  const next = remaining == null ? null : Math.min(orderKobo, remaining);
  return (
    <section aria-label="Online collection limits" className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
      <p className="font-semibold text-slate-950">Online collections</p>
      <p className="tabular-nums">{money(orderKobo)} per order · {money(held * 100)} held at once</p>
      {remaining == null ? <p>Remaining capacity unavailable. Limits are checked at checkout.</p> : <>
        <progress aria-label="Remaining collection capacity" className="block h-2 w-full accent-emerald-700"
          max={held * 100} value={remaining} />
        <p><strong className="tabular-nums">{money(remaining)}</strong> remaining after pending and held payments.</p>
        <p>This is not a daily limit. Capacity changes as payments clear and is checked again at checkout.</p>
      </>}
      {amount > orderKobo ? <p role="alert" className="font-medium text-amber-900">This amount exceeds your per-order limit. Check your verification options before sharing.</p>
        : next != null && (amount > next || next < 10000) && <p role="alert" className="font-medium text-amber-900">Not enough capacity right now. Wait for pending payments to clear before sharing a new payment link.</p>}
    </section>
  );
}

export function InvoiceCapacity({ amount }: { amount: number }) {
  const status = useQuery({
    queryKey: ["merchantVerification"], queryFn: getMerchantVerification, retry: false,
    refetchOnWindowFocus: true, staleTime: 0,
  });
  if (status.isError) return <p role="alert">Could not check collection limits. <button type="button"
    className="underline" onClick={() => void status.refetch()}>Retry</button></p>;
  if (!status.data) return <p role="status">Checking collection limits…</p>;
  return <CollectionCapacity data={status.data} amount={amount} />;
}
