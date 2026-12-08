import Link from "next/link";
import { helpTopics } from "../../help-topics";

export default function TroubleshootingPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-12 text-slate-900">
      <Link href="/" className="font-semibold text-emerald-800 underline">← Help Center</Link>
      <header><p className="mt-6 text-sm font-semibold text-emerald-800">TROUBLESHOOTING · REVIEWED DECEMBER 2026</p>
        <h1 className="mt-3 text-3xl font-bold">A safe next step when something goes wrong</h1>
        <p className="mt-4">Check whether your last action completed before retrying. An error message does not prove a payment, invoice or message failed.</p></header>
      {helpTopics.map((topic) => <section key={topic.id} id={topic.id} className="scroll-mt-24 rounded-xl border border-slate-200 p-6">
        <h2 className="text-xl font-bold">{topic.title}</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5">{topic.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>)}
      <section className="rounded-xl bg-emerald-50 p-6">
        <h2 className="text-xl font-bold">What support needs</h2>
        <p className="mt-3">Describe the task, what you expected, what happened, and the approximate time. Include a WEB- or BOT- reference, if shown. For a payment, include the provider reference and amount, but not card details, OTPs, PINs, passwords or customer data.</p>
        <p className="mt-3">Unexpected signed-in web errors may create a deduplicated ticket. A displayed ticket reference confirms it was recorded; an error or “reporting unavailable” message does not. Public contact receipts appear by email, not in private account tickets.</p>
        <p className="mt-3">The assistant cannot verify a bank deposit, mark an invoice paid, change your balance or promise delivery. Support must investigate uncertain settlement.</p>
        <a href="https://suoops.com/dashboard/support" className="mt-5 inline-block rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white">Open Help &amp; tickets</a>
        <Link href="/contact" className="ml-4 inline-block py-3 font-semibold text-emerald-900 underline">Contact without signing in</Link>
      </section>
    </main>
  );
}
