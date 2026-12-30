import type { Metadata } from "next";

import { getConfig } from "@/lib/config";
import { PoweredByLink } from "@/components/powered-by-link";
import { fetchPublicQuote } from "@/features/jobs/api";
import { KIND_LABELS, formatNaira, lagosDate, lagosDateTime } from "@/features/jobs/logic";
import type { LineKind, PublicQuote } from "@/features/jobs/types";
import { QuoteDecision } from "./quote-decision";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = { title: "Quote", robots: { index: false, follow: false } };

const STATE: Partial<Record<PublicQuote["status"], string>> = {
  approved: "You approved this quote",
  invoiced: "You approved this quote",
  declined: "You declined this quote",
  expired: "This quote has expired — ask the business for a new one",
};

export default async function PublicQuotePage({ params }: RouteProps) {
  const { token } = await params;
  let quote: PublicQuote | null = null;
  let errored = false;
  try {
    quote = await fetchPublicQuote(getConfig().apiBaseUrl, token);
  } catch {
    errored = true;
  }
  if (!quote) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">{errored ? "Couldn’t load this quote" : "Quote not found"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {errored ? "Check your connection and refresh this page." : "Check that you opened the full link the business sent you."}
        </p>
      </main>
    );
  }
  const name = quote.store.name || "Business";
  const state = STATE[quote.status];
  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8 text-slate-900">
      <header className="flex items-center gap-3">
        {quote.store.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={quote.store.logo_url} alt="" className="h-12 w-12 rounded-xl border object-contain" />
        ) : (
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-lg font-bold text-white">{name[0]?.toUpperCase()}</div>
        )}
        <div className="min-w-0">
          <p className="break-words font-semibold">{name}</p>
          <p className="text-xs text-slate-500">Quote {quote.number}{quote.job_tag ? ` · job ${quote.job_tag}` : ""}</p>
        </div>
      </header>

      <section aria-labelledby="quote-title" className="mt-6 rounded-2xl border p-5">
        {quote.customer_first_name && <p className="text-sm text-slate-600">For {quote.customer_first_name}</p>}
        <h1 id="quote-title" className="text-xl font-bold break-words">{quote.title || "Your quote"}</h1>
        <ul className="mt-4 divide-y text-sm">
          {quote.lines.map((line, index) => (
            <li key={index} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block break-words">{line.description}</span>
                <span className="text-xs text-slate-500">
                  {KIND_LABELS[line.kind]} · {line.quantity} × {line.customer_supplied ? "your own part" : formatNaira(line.unit_price)}
                </span>
              </span>
              <span className="shrink-0">{line.customer_supplied ? "—" : formatNaira(line.amount)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t pt-2 text-sm">
          {(Object.keys(quote.totals) as LineKind[]).filter((k) => Number(quote.totals[k]) > 0).map((k) => (
            <div key={k} className="flex justify-between text-slate-600"><dt>{KIND_LABELS[k]}</dt><dd>{formatNaira(quote.totals[k])}</dd></div>
          ))}
          <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{formatNaira(quote.total)}</dd></div>
        </dl>
        {quote.notes && <p className="mt-3 whitespace-pre-line text-sm">{quote.notes}</p>}
        {quote.valid_until && quote.can_decide && <p className="mt-3 text-xs text-slate-500">Valid until {lagosDate(quote.valid_until)}</p>}
      </section>

      {quote.can_decide ? <QuoteDecision token={token} /> : state && (
        <p role="status" className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm font-medium">
          {state}{quote.decided_at && quote.status !== "expired" ? ` on ${lagosDateTime(quote.decided_at)}` : ""}.
        </p>
      )}

      {quote.store.whatsapp_url && (
        <div className="mt-6">
          <a className="inline-flex min-h-11 items-center font-semibold underline" href={quote.store.whatsapp_url}>Questions? Message {name}</a>
        </div>
      )}
      <PoweredByLink surface="quote" className="mt-8" />
    </main>
  );
}
