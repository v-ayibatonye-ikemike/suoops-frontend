import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import type { components } from "@/api/types.generated";
import type { TaxIdentity } from "@/features/tax/identity";
import { action, heading, panel, Retry } from "./tax-ui";

export type Report = Omit<components["schemas"]["TaxReportOut"], "pit_amount" | "cit_amount"> &
  Pick<TaxIdentity, "regime" | "cit_mode"> & {
  pit_amount: number | null;
  cit_amount: number | null;
  debug_info?: {
    total_invoices_in_period: number;
    paid_invoices: number;
    non_refunded_invoices: number;
    invoices_counted_for_basis: number;
    calculated_revenue: number;
    top_5_invoices?: { invoice_id: string; amount: number; status: string; created_at: string | null }[];
  };
};

type Props = { report: Report; money: (number: number) => string };

interface Income {
  label: string;
  estimates: Record<string, string>;
  notice?: string;
  band?: string;
  exportable: boolean;
}

export function incomeFor(report: Report, identity: TaxIdentity | undefined, money: Props["money"]): Income {
  const review = {
    label: "Income tax · Review required", estimates: {}, exportable: false,
    notice: "Check your income tax profile before downloading.",
  };
  if (!identity || report.regime !== identity.regime) return review;
  if (report.regime === "PIT") {
    if (report.period_type !== "year") return {
      label: "Income and expenses",
      estimates: {},
      notice: "Personal income tax is estimated yearly, not for shorter periods.",
      exportable: report.pit_amount == null,
    };
    return {
      label: "Estimated personal income tax (PIT)",
      estimates: { "Estimated PIT": report.pit_amount == null ? "Unavailable" : money(report.pit_amount) },
      band: report.pit_amount == null ? undefined : report.pit_band_info,
      exportable: true,
    };
  }
  if (report.regime !== "CIT" || report.cit_mode !== identity.cit_mode) return review;
  const estimate = report.cit_amount == null ? "Unavailable" : money(report.cit_amount);
  if (report.cit_mode === "scenarios") return {
    label: "Company income tax (CIT) scenarios",
    estimates: { "0% scenario": money(0), "30% scenario": estimate },
    notice: "Review required. These scenarios do not confirm an exemption.",
    exportable: true,
  };
  if (report.cit_mode === "standard") return {
    label: "Estimated company income tax (CIT)",
    estimates: { "Estimated CIT (30%)": estimate }, exportable: true,
  };
  return review;
}

function Rows({ values }: { values: Record<string, string | number> }) {
  return (
    <dl className="divide-y divide-brand-border">
      {Object.entries(values).map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-4 py-3">
          <dt className="text-brand-textMuted">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Breakdown({ report, money, income }: Props & { income: Income }) {
  const info = report.debug_info;
  const amount = (value: number) => value == null ? "Unavailable" : money(value);
  return (
    <section className={panel}>
      <h2 className={heading}>How this report was calculated</h2>
      {report.alerts?.map((alert, i) => (
        <p key={i} className="p-4" role={alert.severity === "error" ? "alert" : undefined}>
          <strong className="capitalize">{alert.severity}: </strong>{alert.message}
        </p>
      ))}
      <Rows values={{
        Revenue: amount(report.total_revenue),
        Expenses: amount(report.total_expenses),
        "Cost of goods sold": amount(report.cogs_amount),
        "Assessable profit": amount(report.assessable_profit),
        ...(income.band && { "Personal income tax band": income.band }),
        "VAT collected": report.is_vat_eligible === false ? "Unavailable in this report" : amount(report.vat_collected),
        "Development levy": amount(report.levy_amount),
      }} />
      <p className="p-4 text-brand-textMuted">Outside sales entered in your profile help determine business size. They are not added to this report’s profit.</p>
      {info && <details>
        <summary className="cursor-pointer p-4 font-semibold">Invoice breakdown</summary>
        <Rows values={{
          "Total invoices": info.total_invoices_in_period, Paid: info.paid_invoices,
          "Not cancelled or refunded": info.non_refunded_invoices, "Used in this report": info.invoices_counted_for_basis,
          "Calculated revenue": amount(info.calculated_revenue),
        }} />
        {!!info.top_5_invoices?.length && <h3 className={heading}>Top invoices by amount</h3>}
        {info.top_5_invoices?.map(inv => (
          <p key={inv.invoice_id} className="px-4 pb-3">
            {inv.invoice_id} · {amount(inv.amount)} · {inv.status} {inv.created_at && new Date(inv.created_at).toLocaleDateString()}
          </p>
        ))}
      </details>}
    </section>
  );
}

interface Expense {
  id: number;
  amount: string | number;
  merchant: string | null;
  expense_date: string;
  created_at: string;
  record_status: string;
  receipt_url: string | null;
}

export function Expenses({ report, money }: Props) {
  const { start_date, end_date } = report;
  const expenses = useQuery({
    queryKey: ["taxExpenses", start_date, end_date],
    enabled: !!start_date && !!end_date,
    queryFn: async () => {
      const { data } = await apiClient.get<Expense[]>("/expenses/", { params: { start_date, end_date, limit: 200, paid_only: true } });
      if (!Array.isArray(data)) throw new Error("Expenses unavailable");
      return data;
    },
  });
  return (
    <section className={panel}>
      <h2 className={heading}>Recorded expenses</h2>
      <Rows values={{
        Total: report.total_expenses == null ? "Unavailable" : money(report.total_expenses),
        "Receipt attached": report.documented_expenses == null ? "Unavailable" : money(report.documented_expenses),
        "Self-reported": report.self_reported_expenses == null ? "Unavailable" : money(report.self_reported_expenses),
        "Needs review": report.flagged_expenses == null ? "Unavailable" : money(report.flagged_expenses),
      }} />
      <details>
        <summary className={`${heading} cursor-pointer`}>View individual expenses</summary>
      {!start_date || !end_date ? <p className="p-4">Itemised expenses are unavailable without report dates.</p> :
        expenses.isError ? <Retry message="Could not load the expenses for this report." label="Retry report expenses"
          retry={expenses.refetch} busy={expenses.isFetching} /> :
        expenses.isPending ? <p role="status" className="p-4">Loading report expenses…</p> :
        !expenses.data.length ? <p className="p-4">No expenses recorded for this period.</p> :
        <ul className="divide-y divide-brand-border">
          {expenses.data.map(exp => (
            <li key={exp.id} className="p-4">
              <div className="flex flex-wrap justify-between gap-2 font-semibold">
                <span>{exp.merchant || "Unknown vendor"}</span><span>{money(Number(exp.amount))}</span>
              </div>
              <p className="mt-1 text-brand-textMuted">
                {exp.expense_date || new Date(exp.created_at).toLocaleDateString()} ·{" "}
                {exp.record_status === "flagged" ? "Needs review" : exp.record_status === "documented" ? "Receipt attached" : "Self-reported"}
              </p>
              {exp.receipt_url && <a href={exp.receipt_url} className={action} target="_blank" rel="noopener noreferrer">
                View receipt<span className="sr-only"> for {exp.merchant || exp.id}</span>
              </a>}
            </li>
          ))}
        </ul>}
      </details>
    </section>
  );
}
