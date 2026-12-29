"use client";

import { useState } from "react";
import Link from "next/link";
import { useIsMutating, useMutation, useQuery } from "@tanstack/react-query";
import { ChevronRight, Download, ReceiptText } from "lucide-react";
import { apiClient } from "@/api/client";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { useIdentity } from "@/features/tax/identity";
import { IdentityPanel } from "./identity-panel";
import { useCurrency } from "@/hooks/use-currency";
import { defaultPeriod, Periods, reportParams } from "./periods";
import { Breakdown, Expenses, incomeFor, type Report } from "./report-details";
import { action, CacRow, heading, panel, primary, Retry, useRegistration } from "./tax-ui";

function Readiness() {
  const profile = useRegistration();
  const reg = profile.data;
  return (
    <details className={panel}>
      <summary className={`${heading} cursor-pointer`}>Registration and VAT status</summary>
      <p className="p-4 text-brand-textMuted">Saved details do not confirm tax compliance, filing or payment.</p>
      {profile.isPending ? <p role="status" className="p-4">Loading tax profile…</p> :
        profile.isError || !reg ? <Retry message="Could not load your tax profile." label="Retry tax profile"
          retry={profile.refetch} busy={profile.isFetching} /> : <>
          <CacRow registration={reg} />
          <div className="p-4">Tax ID · <strong>{reg.tin_verified ? "Previously verified" : reg.tin ? "Saved" : "Not added"}</strong></div>
          <div className="p-4">VAT · <strong>{reg.vat_registered ? "Registered" : "Not registered"}</strong></div>
        </>}
    </details>
  );
}

function Actions({ report }: { report?: Report }) {
  const { activeStep, complete } = useBusinessWorkflow();
  const { completed } = useNextStep();
  const download = useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.get(`/tax/reports/${id}/download`);
      if (!data.pdf_url) throw new Error("PDF unavailable");
      return data.pdf_url as string;
    },
  });
  return (
    <section className={panel}>
      <h2 className={heading}>Report PDF</h2>
      <div className="p-4">
        <button className={primary} disabled={!report?.id || download.isPending || activeStep === "review-tax-report"} onClick={async () => {
          if (report?.id && window.confirm("I confirm these records are accurate and supported where required. SuoOps organizes your records but does not certify expenses or provide tax advice.")) {
            const tab = window.open("", "_blank");
            if (tab) tab.opener = null;
            try {
              const url = await download.mutateAsync(report.id);
              completed("tax_report_downloaded");
              if (tab && !tab.closed) {
                tab.location.replace(url);
                complete("download-tax-report");
              }
            } catch (error) {
              tab?.close();
              console.error("Could not open tax report", error);
            }
          }
        }}>
          <Download aria-hidden size={18} />{download.isPending ? "Preparing PDF…" : "Download report"}
        </button>
        {download.isError && <p className="mt-2 text-red-800" role="alert">Could not download this report. Please try again.</p>}
        {download.data && <a className={action} href={download.data} target="_blank" rel="noopener noreferrer"
          onClick={() => complete("download-tax-report")}>Open PDF if it didn’t open</a>}
      </div>
      <Link className="flex items-center gap-2 p-4 font-semibold text-brand-teal" href="/dashboard/expenses">
        <ReceiptText aria-hidden size={18} />Manage expenses<ChevronRight className="ml-auto" aria-hidden size={18} />
      </Link>
    </section>
  );
}

export default function TaxPage() {
  const { activeStep, complete } = useBusinessWorkflow();
  const { formatWhole } = useCurrency();
  const [period, setPeriod] = useState(defaultPeriod);
  const identity = useIdentity(period.year);
  const saving = useIsMutating({ mutationKey: ["saveTaxIdentity", period.year] }) > 0;
  const params = reportParams(period);
  const query = useQuery({
    queryKey: ["taxReport", params],
    queryFn: async () => {
      const { data } = await apiClient.post<Report>("/tax/reports/generate", null, { params });
      if (data.year != null && data.year !== params.year) throw new Error("Incorrect report year");
      return data;
    },
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const report = query.isSuccess && !query.isFetching && !saving ? query.data : undefined;
  const income = report && incomeFor(report, identity.isSuccess && !identity.isFetching ? identity.data : undefined, formatWhole);
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 text-sm text-brand-text [overflow-wrap:anywhere] sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Tax</h1>
        <Link className={action} href="/dashboard/tax/profile">Edit tax profile</Link>
      </header>
      <section id="tax-report" className="rounded-2xl bg-brand-evergreen p-5 text-white sm:p-7" aria-live="polite">
        <h2 className="font-semibold text-brand-citrus">{identity.isFetching ? "Income tax" : income?.label ?? "Income tax"}</h2>
        {saving || query.isFetching || query.isPending || identity.isFetching ? <p role="status" className="py-5">Calculating your estimate…</p> :
          !report || !income ? <div className="mt-3"><Retry message="Could not load this tax report." label="Retry tax report"
            busy={query.isFetching} retry={query.refetch} /></div> : <>
            {Object.entries(income.estimates).map(([label, value]) => <p key={label} className="mt-2 text-3xl font-bold tabular-nums">
              {report.cit_mode === "scenarios" && report.regime === "CIT" && <span className="block text-base">{label}</span>}
              {value}
            </p>)}
            {income.notice && <p className="mt-3">{income.notice}</p>}
            {report.regime === "PIT" && income.exportable && report.period_type !== "year" && (
              <button type="button" className="min-h-11 font-semibold underline underline-offset-4"
                onClick={() => setPeriod(previous => ({ ...previous, type: "year" }))}>View annual estimate</button>
            )}
            {!income.exportable && <button className="min-h-11 underline" onClick={() => { identity.refetch(); query.refetch(); }}>Regenerate report</button>}
            <p className="mt-2 font-medium">{report.period_label} · {period.basis === "paid" ? "Paid invoices" : "All invoices"}</p>
            <p className="mt-3 text-brand-mint">An estimate from your SuoOps records, not a tax bill or a filed return.</p>
          </>}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Periods value={period} onChange={setPeriod} />
        <Actions key={JSON.stringify([params, query.dataUpdatedAt, income?.exportable])} report={income?.exportable ? report : undefined} />
        {report && income && <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-2">
          <Breakdown report={report} money={formatWhole} income={income} />
          <Expenses report={report} money={formatWhole} />
          {activeStep === "review-tax-report" && income.exportable && report.id && (
            <button type="button" className={primary} onClick={() => complete("review-tax-report")}>I reviewed this period</button>
          )}
        </div>}
        <div className="space-y-4 lg:col-start-2 lg:row-start-2">
          <IdentityPanel query={identity} year={period.year} />
          <Readiness />
        </div>
      </div>
    </div>
  );
}
