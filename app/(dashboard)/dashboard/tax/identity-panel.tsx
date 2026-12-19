import { useState } from "react";
import { entities, useSaveIdentity, type TaxIdentity, type useIdentity } from "@/features/tax/identity";
import { action, field, heading, panel, primary, Retry } from "./tax-ui";

function ngn(value: string | null) {
  if (!value) return "Not provided";
  const [whole, fraction] = value.split(".");
  return `₦${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${fraction ? `.${fraction}` : ""}`;
}

export function IdentityPanel({ query, year }: { query: ReturnType<typeof useIdentity>; year: number }) {
  return (
    <section className={panel}>
      <h2 className={heading}>Income tax profile · {year}</h2>
      {query.isPending ? <p role="status" className="p-4">Loading annual figures…</p> :
        query.isError || query.data.year !== year ?
          <Retry message={`Could not load the ${year} income tax profile.`} label="Retry income tax profile" busy={query.isFetching} retry={query.refetch} /> :
          <Identity key={year} data={query.data} />}
    </section>
  );
}

function Identity({ data }: { data: TaxIdentity }) {
  const [editing, setEditing] = useState(false);
  const save = useSaveIdentity(data.year);
  const verified = data.source === "verified";
  const summary = {
    "Legal entity": `${entities[data.entity]} · ${data.source}`,
    "Income tax": data.regime === "review" ? "Needs review"
      : data.regime === "PIT" ? "Personal income tax"
      : data.cit_mode === "standard" ? "Company income tax" : "Company income tax · needs review",
    "Annual turnover": ngn(data.turnover),
  };
  const details = {
    "Internal business size": data.size,
    "Recorded annual sales": ngn(data.recorded_turnover),
    "Sales outside SuoOps": ngn(data.external_turnover),
    "Declared total for comparison": ngn(data.declared_turnover),
    "Fixed assets": ngn(data.fixed_assets),
    "Professional services": data.professional_services == null ? "Not provided" : data.professional_services ? "Yes" : "No",
  };
  return <>
    <dl className="space-y-2 p-4">
      {Object.entries(summary).map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-x-3">
        <dt className="text-brand-textMuted">{name}</dt><dd className="font-semibold tabular-nums">{value}</dd>
      </div>)}
    </dl>
    <div className="space-y-2 p-4">
      {data.regime === "CIT" && data.cit_mode !== "standard" && <p>No company tax exemption is confirmed.</p>}
      {data.alerts.map((message, i) => <p className="rounded-xl bg-amber-50 p-3 text-amber-950" key={i}>{message}</p>)}
      {save.isSuccess && <p role="status">Income tax profile saved.</p>}
      {!editing && <button className={action} onClick={() => { save.reset(); setEditing(true); }}>Edit income tax profile</button>}
    </div>
    <details>
      <summary className={`${heading} cursor-pointer`}>Annual figures and business size</summary>
      <dl className="space-y-2 px-4 pb-3">
        {Object.entries(details).map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-x-3">
          <dt className="text-brand-textMuted">{name}</dt><dd className="font-semibold tabular-nums">{value}</dd>
        </div>)}
      </dl>
      <p className="px-4 pb-4 text-brand-textMuted">Internal size does not determine your legal tax treatment.</p>
    </details>
    {editing && <form onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const services = form.get("services");
      save.mutate({
        ...(!verified && { entity: form.get("entity") as TaxIdentity["entity"] }),
        external_turnover: String(form.get("external")),
        declared_turnover: String(form.get("declared")) || null,
        fixed_assets: String(form.get("assets")) || null,
        professional_services: services === "" ? null : services === "yes",
      }, { onSuccess: () => setEditing(false) });
    }}>
      <fieldset className="min-w-0 space-y-4 p-4" disabled={save.isPending}>
        <label className="block">Entity type
          <select key={data.entity} className={field} name="entity" disabled={verified} defaultValue={data.entity}>
            {Object.entries(entities).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {verified && <p>Verified entity · read-only</p>}
        <p>Use NGN for {data.year}. Enter only sales not already recorded in SuoOps. The optional total includes all sales and is for comparison only.</p>
        {([
          ["external", "Outside sales", data.external_turnover],
          ["declared", "Total annual sales (optional)", data.declared_turnover],
          ["assets", "Fixed assets (optional)", data.fixed_assets],
        ] as const).map(([name, label, value]) => <label key={name} className="block">{label}
          <input className={field} name={name} inputMode="decimal" required={name === "external"}
            pattern="[0-9]+(\.[0-9]{1,2})?" title="Enter a non-negative amount with up to two decimal places" defaultValue={value ?? ""} />
        </label>)}
        <label className="block">Provide professional services?
          <select className={field} name="services" defaultValue={data.professional_services == null ? "" : data.professional_services ? "yes" : "no"}>
            <option value="">Not sure</option><option value="yes">Yes</option><option value="no">No</option>
          </select>
        </label>
        {save.isError && <p role="alert">Could not save your income tax profile. Check the figures and retry.</p>}
        <button className={primary}>{save.isPending ? "Saving…" : `Save ${data.year} profile`}</button>
        <button type="button" className={action} onClick={() => setEditing(false)}>Cancel</button>
      </fieldset>
    </form>}
  </>;
}
