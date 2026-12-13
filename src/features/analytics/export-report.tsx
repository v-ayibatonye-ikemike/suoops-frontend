import { useState } from "react";
import { Download } from "lucide-react";
import type { AnalyticsDashboard } from "@/api/analytics";

function cell(value: string | number) {
  if (typeof value === "number") return String(value);
  const text = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function reportCsv(data: AnalyticsDashboard) {
  const rows: (string | number)[][] = [
    ["Period", "From", "To", "Currency"],
    [data.period, data.start_date, data.end_date, data.currency],
    [],
    ["Section", "Metric", "Value"],
  ];
  for (const section of ["revenue", "invoices", "customers", "aging"] as const) {
    for (const [metric, value] of Object.entries(data[section])) {
      if (typeof value === "number") rows.push([section, metric.replaceAll("_", " "), value]);
    }
  }
  rows.push([], ["Month", "Revenue", "Expenses", "Profit", "Invoice count"]);
  for (const t of data.monthly_trends) {
    rows.push([t.month, t.revenue, t.expenses, t.profit, t.invoice_count]);
  }
  return rows.map(row => row.map(cell).join(",")).join("\r\n");
}

export function ExportReport({ data }: { data: AnalyticsDashboard }) {
  const [failed, setFailed] = useState(false);
  function download() {
    setFailed(false);
    try {
      const file = new Blob(["\uFEFF", reportCsv(data)], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(file);
      try {
        link.href = url;
        link.download = `insights-${data.period}-${data.currency}-${data.end_date}.csv`;
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
      }
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="lg:order-last">
      <button type="button" onClick={download} title="Download dashboard metrics and monthly trends as CSV"
        className="flex min-h-11 items-center gap-2 rounded-xl border border-brand-border bg-white px-3 text-sm font-semibold text-brand-jadeText">
        <Download aria-hidden size={16} />Export report
      </button>
      {failed && <p role="alert" className="text-sm text-rose-900">Export failed. Please try again.</p>}
    </div>
  );
}
