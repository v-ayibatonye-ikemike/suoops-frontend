"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useIdentity } from "@/features/tax/identity";
import { IdentityPanel } from "./identity-panel";
import { useUpdateTaxProfile } from "@/features/tax/use-update-tax-profile";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { action, CacRow, field, heading, panel, primary, Retry, useRegistration, type Registration } from "./tax-ui";

export default function TaxProfileSettings() {
  const profile = useRegistration();
  const current = new Date().getFullYear();
  const [year, setYear] = useState(current);
  const identity = useIdentity(year);
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-5 text-sm text-brand-text [overflow-wrap:anywhere]">
      <Link className={action} href="/dashboard/tax"><ArrowLeft size={18} aria-hidden />Back to Tax</Link>
      <header className="rounded-2xl bg-brand-evergreen p-6 text-white">
        <h1 className="text-2xl font-bold">Tax profile</h1>
        <p className="mt-2 text-brand-mint">Manage the details used in reports and VAT on invoices.</p>
      </header>
      <label className="block">Income tax year
        <select className={field} value={year} onChange={event => setYear(Number(event.target.value))}>
          {Array.from({ length: 12 }, (_, i) => <option key={i}>{current + 1 - i}</option>)}
        </select>
      </label>
      <IdentityPanel query={identity} year={year} />
      {profile.isPending ? <p role="status">Loading tax profile…</p> : !profile.data ? (
        <Retry message="Could not load your tax profile. Your registration status is not confirmed."
          label="Retry tax profile" retry={profile.refetch} busy={profile.isFetching} />
      ) : (
        <>
          {profile.isError && <Retry message="Could not refresh your profile. Check your details before saving."
            label="Retry tax profile" retry={profile.refetch} busy={profile.isFetching} />}
          <ProfileForm registration={profile.data} />
        </>
      )}
    </div>
  );
}

function ProfileForm({ registration }: { registration: Registration }) {
  const update = useUpdateTaxProfile();
  const { activeStep, complete } = useBusinessWorkflow();
  const { completed } = useNextStep();
  const initial = {
    tin: registration.tin || "",
    business_type: registration.business_type || "mixed",
    vat_status: registration.vat_registered ? "registered" : "not_registered",
    vat_registration_number: registration.vat_number || "",
    vat_apply_to: registration.vat_apply_to || "all",
    withholding_vat_applies: !!registration.withholding_vat_applies,
  };
  const [draft, setDraft] = useState<typeof initial | null>(null);
  const values = draft ?? initial;
  const registered = values.vat_status === "registered";
  const dirty = (Object.keys(initial) as (keyof typeof initial)[]).some(key => values[key] !== initial[key]);
  function change(patch: Partial<typeof initial>) {
    update.reset();
    setDraft({ ...values, ...patch });
  }
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (!dirty || update.isPending) return;
      const { tin, vat_registration_number, business_type, vat_apply_to, withholding_vat_applies } = values;
      update.mutate({
        business_type, vat_apply_to, withholding_vat_applies, vat_registered: registered,
        ...(tin && { tin }),
        ...(vat_registration_number.trim() && { vat_registration_number: vat_registration_number.trim() }),
      }, { onSuccess: () => {
        setDraft(null);
        complete("save-tax-profile");
        completed("tax_profile_saved");
      } });
    }}>
      <fieldset disabled={update.isPending} className="min-w-0 space-y-4">
        <section className={panel}>
          <h2 className={heading}>Business details</h2>
          <CacRow registration={registration} />
          <label className="block p-4">What do you sell?
            <select className={field} value={values.business_type} onChange={e => change({ business_type: e.target.value })}>
              <option value="goods">Goods</option>
              <option value="services">Services</option>
              <option value="mixed">Goods and services</option>
            </select>
          </label>
          <div className="p-4">
            <label>Tax ID or legacy TIN
              <input className={field} placeholder="13-digit Tax ID or legacy TIN" maxLength={13}
                required={!!initial.tin} value={values.tin} aria-describedby="tin-help"
                onChange={e => change({ tin: e.target.value.replace(/[^0-9-]/g, "") })} />
            </label>
            <p id="tin-help" className="mt-2 text-brand-textMuted">
              {registration.tin_verified && values.tin === initial.tin && "Previously verified Tax ID retained. "}
              A valid Tax ID alone does not establish VAT liability.
            </p>
            <a className={action} href="https://www.nrs.gov.ng/taxpayer-services/taxpayer-validation"
              target="_blank" rel="noopener noreferrer">Validate separately on NRS</a>
          </div>
        </section>
        <section className={panel}>
          <h2 className={heading}>VAT on invoices</h2>
          <div className="p-4">
            <label>VAT status
              <select className={field} value={values.vat_status} onChange={e => change({ vat_status: e.target.value })}>
                <option value="not_registered">Not VAT registered</option>
                <option value="registered">VAT registered</option>
                <option value="exempt">VAT exempt</option>
              </select>
            </label>
            <p className="mt-2 text-brand-textMuted">{registered ? "7.5% VAT applies to taxable sales."
              : values.vat_status === "exempt" ? "VAT is off. This is saved as not registered."
              : "VAT is off on your invoices."}</p>
          </div>
          {registered && <>
            <label className="block p-4">VAT registration number
              <input className={field} maxLength={15} required={!!initial.vat_registration_number}
                value={values.vat_registration_number} onChange={e => change({ vat_registration_number: e.target.value })} />
            </label>
            <label className="block p-4">Apply VAT to
              <select className={field} value={values.vat_apply_to} onChange={e => change({ vat_apply_to: e.target.value })}>
                <option value="all">All invoices</option>
                <option value="selected">Selected invoices</option>
              </select>
            </label>
            <label className="flex items-center gap-3 p-4">
              <input type="checkbox" className="size-5 accent-brand-evergreen" checked={values.withholding_vat_applies}
                onChange={e => change({ withholding_vat_applies: e.target.checked })} />
              Withholding VAT applies
            </label>
          </>}
        </section>
        {update.isError && <p role="alert" className="text-red-800">Could not save your tax profile. Check your details and try again.</p>}
        {update.isSuccess && <p role="status">Tax profile saved.</p>}
        <button className={primary} disabled={!dirty} type="submit">{update.isPending ? "Saving…" : "Save tax profile"}</button>
        {activeStep === "save-tax-profile" && !dirty && !update.isError && (
          <button className={action} type="button" onClick={() => complete("save-tax-profile")}>
            Confirm my existing tax profile
          </button>
        )}
      </fieldset>
    </form>
  );
}
