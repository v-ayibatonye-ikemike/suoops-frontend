"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronRight, Download, ReceiptText } from "lucide-react";
import { apiClient } from "@/api/client";
import { useTaxCompliance } from "@/features/tax/use-tax";
import { useCurrency } from "@/hooks/use-currency";
import { defaultPeriod, Periods, reportParams } from "./periods";
import { Breakdown, Expenses, type Report } from "./report-details";
import { action, CacRow, heading, panel, primary, Retry, useRegistration } from "./tax-ui";

function Readiness() {
  const profile = useRegistration();
  const compliance = useTaxCompliance();
  const reg = profile.data;
  return (
    <section className={panel}>
      <div className="p-4">
        <h2 className="text-base font-semibold">Tax readiness</h2>
        <p className="mt-1 text-brand-textMuted">These records help you prepare. They do not confirm tax compliance, filing or payment.</p>
      </div>
      {profile.isPending ? <p role="status" className="p-4">Loading tax profile…</p> :
        profile.isError || !reg ? <Retry message="Could not load your tax profile." label="Retry tax profile"
          retry={profile.refetch} busy={profile.isFetching} /> : <>
          <CacRow registration={reg} />
          <div className="p-4">Tax ID · <strong>{reg.tin_verified ? "Previously verified" : reg.tin ? "Saved" : "Not added"}</strong></div>
          <div className="p-4">VAT · <strong>{reg.vat_registered ? "Registered" : "Not registered"}</strong></div>
        </>}
      <Link className="flex items-center justify-between p-4 font-semibold text-brand-teal" href="/dashboard/tax/profile">
        Tax profile <ChevronRight aria-hidden size={20} />
      </Link>
      {compliance.isPending ? <p className="p-4" role="status">Checking business size…</p> :
        compliance.isError || !compliance.data?.business_size ?
          <Retry message="Could not load business size." label="Retry business size" retry={compliance.refetch} busy={compliance.isFetching} /> :
          <div className="p-4">Business size · <strong className="capitalize">{compliance.data.business_size}</strong></div>}
    </section>
  );
}

function Actions({ report }: { report?: Report }) {
  const download = useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.get(`/tax/reports/${id}/download`);
      if (!data.pdf_url) throw new Error("PDF unavailable");
      return data.pdf_url as string;
    },
  });
  return (
    <section className={panel}>
      <h2 className={heading}>Actions</h2>
      <div className="p-4">
        <button className={primary} disabled={!report?.id || download.isPending} onClick={() => {
          if (report?.id && window.confirm("I confirm these records are accurate and supported where required. SuoOps organizes your records but does not certify expenses or provide tax advice.")) {
            download.mutate(report.id, { onSuccess: url => { window.open(url, "_blank", "noopener,noreferrer"); } });
          }
        }}>
          <Download aria-hidden size={18} />{download.isPending ? "Preparing PDF…" : "Download report"}
        </button>
        {download.isError && <p className="mt-2 text-red-800" role="alert">Could not download this report. Please try again.</p>}
        {download.data && <a className={action} href={download.data} target="_blank" rel="noopener noreferrer">Open PDF if it didn’t open</a>}
      </div>
      <Link className="flex items-center gap-2 p-4 font-semibold text-brand-teal" href="/dashboard/expenses">
        <ReceiptText aria-hidden size={18} />Manage expenses<ChevronRight className="ml-auto" aria-hidden size={18} />
      </Link>
    </section>
  );
}

export default function TaxPage() {
  const { formatWhole } = useCurrency();
  const [period, setPeriod] = useState(defaultPeriod);
  const params = reportParams(period);
  const query = useQuery({
    queryKey: ["taxReport", params],
    queryFn: async () => (await apiClient.post<Report>("/tax/reports/generate", null, { params })).data,
    refetchOnWindowFocus: false,
  });
  const report = query.isSuccess && !query.isFetching ? query.data : undefined;
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 text-sm text-brand-text [overflow-wrap:anywhere] sm:px-6">
      <h1 className="text-2xl font-bold">Tax</h1>
      <section className="rounded-2xl bg-brand-evergreen p-5 text-white sm:p-7" aria-live="polite">
        <h2 className="font-semibold text-brand-citrus">Estimated personal income tax (PIT)</h2>
        {query.isFetching || query.isPending ? <p role="status" className="py-5">Calculating your estimate…</p> :
          !report ? <div className="mt-3"><Retry message="Could not load this tax report." label="Retry tax report"
            busy={query.isFetching} retry={query.refetch} /></div> : <>
            <p className="mt-2 text-3xl font-bold tabular-nums sm:text-4xl">
              {report.pit_amount == null ? "Unavailable" : formatWhole(report.pit_amount)}
            </p>
            <p className="mt-2 font-medium">{report.period_label} · {period.basis === "paid" ? "Paid invoices" : "All invoices"}</p>
            <p className="mt-3 text-brand-mint">Based on recorded income and expenses. This is an estimate, not a tax bill or a filed return.</p>
          </>}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Periods value={period} onChange={setPeriod} />
        <Actions key={JSON.stringify(params)} report={report} />
        <div className="lg:col-start-2 lg:row-start-2"><Readiness /></div>
        {report && <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-2">
          <Breakdown report={report} money={formatWhole} />
          <Expenses report={report} money={formatWhole} />
        </div>}
      </div>
    </div>
  );
}
