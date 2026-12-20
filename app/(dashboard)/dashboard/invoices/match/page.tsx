import Link from "next/link";
import { MatchTransfers } from "@/features/invoices/match-transfers";

export default function MatchTransfersPage() {
  return <main className="min-h-screen">
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
      <Link href="/dashboard/invoices" className="text-sm underline">Back to invoices</Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold text-brand-text">Match transfers</h1>
      <MatchTransfers />
    </div>
  </main>;
}
