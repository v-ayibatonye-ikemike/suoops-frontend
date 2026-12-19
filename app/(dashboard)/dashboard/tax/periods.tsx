import { field, heading, panel } from "./tax-ui";

export interface Period {
  type: "day" | "week" | "month" | "year";
  year: number;
  month: number;
  day: number;
  week: number;
  basis: "paid" | "all";
}

function monthOffset(offset: number) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function defaultPeriod(): Period {
  return { ...monthOffset(1), type: "month", day: 1, week: 1, basis: "paid" };
}

function days({ year, month }: Period) {
  return new Date(year, month, 0).getDate();
}

export function reportParams({ type, year, month, day, week, basis }: Period) {
  return {
    period_type: type, year, basis, force: true,
    ...(type === "week" && { week }),
    ...((type === "month" || type === "day") && { month }),
    ...(type === "day" && { day }),
  };
}

export function Periods({ value, onChange }: { value: Period; onChange: (period: Period) => void }) {
  function change(patch: Partial<Period>) {
    const next = { ...value, ...patch };
    onChange({ ...next, day: Math.min(next.day, days(next)) });
  }
  function numberSelect(key: "year" | "month" | "day" | "week", count: number, start = 1) {
    return (
      <label className="min-w-0 capitalize">{key}
        <select className={field} aria-label={`Tax report ${key}`} value={value[key]}
          onChange={e => change({ [key]: Number(e.target.value) })}>
          {Array.from({ length: count }, (_, index) => {
            const n = index + start;
            return <option key={n} value={n}>{key === "month"
              ? new Date(2000, index).toLocaleString("en", { month: "short" }) : n}</option>;
          })}
        </select>
      </label>
    );
  }
  return (
    <section className={panel}>
      <h2 className={heading}>Report period</h2>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
        <label>Period
          <select className={field} aria-label="Tax report period" value={value.type}
            onChange={e => change({ type: e.target.value as Period["type"] })}>
            <option value="day">Daily</option><option value="week">Weekly</option>
            <option value="month">Monthly</option><option value="year">Yearly</option>
          </select>
        </label>
        {numberSelect("year", 12, value.year - 10)}
        {(value.type === "month" || value.type === "day") && numberSelect("month", 12)}
        {value.type === "day" && numberSelect("day", days(value))}
        {value.type === "week" && numberSelect("week", 53)}
      </div>
      <div className="grid grid-cols-2 gap-2 p-4" role="group" aria-label="Invoice basis"
        aria-describedby={value.basis === "all" ? "tax-basis-help" : undefined}>
        {(["paid", "all"] as const).map(basis => (
          <button key={basis} aria-pressed={value.basis === basis} onClick={() => change({ basis })}
            className="min-h-11 rounded-xl bg-brand-mint font-semibold aria-pressed:bg-brand-evergreen aria-pressed:text-white">
            {basis === "paid" ? "Paid invoices" : "All invoices"}
          </button>
        ))}
        {value.basis === "all" && <p id="tax-basis-help" className="col-span-2 text-brand-textMuted">
          Includes unpaid invoices. Excludes cancelled and refunded invoices.
        </p>}
      </div>
      <details>
        <summary className="cursor-pointer p-4 font-semibold text-brand-teal">Report history</summary>
        <p className="px-4 text-brand-textMuted">Recalculate a recent month using the latest records and selected invoice basis.</p>
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => {
            const { year, month } = monthOffset(i + 1);
            return (
              <button key={i} className="min-h-11 rounded-xl border border-brand-border aria-pressed:bg-brand-mint"
                aria-pressed={value.type === "month" && value.year === year && value.month === month}
                onClick={() => change({ type: "month", year, month })}>
                {new Date(year, month - 1).toLocaleString("en", { month: "short", year: "numeric" })}
              </button>
            );
          })}
        </div>
      </details>
    </section>
  );
}
