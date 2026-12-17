import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";

export const panel = "min-w-0 rounded-2xl border border-brand-border bg-white shadow-card divide-y divide-brand-border";
export const heading = "p-4 font-semibold text-base text-brand-evergreen";
export const field = "mt-1 block w-full min-h-11 rounded-xl border border-brand-textMuted/60 bg-white px-3 text-base text-brand-text";
export const action = "inline-flex min-h-11 items-center justify-center gap-2 font-semibold text-brand-teal underline underline-offset-4 disabled:opacity-60";
export const primary = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-60";

export interface Registration {
  tin: string | null;
  tin_verified?: boolean;
  vat_registered: boolean;
  vat_number: string | null;
  business_type: string;
  vat_apply_to: string;
  withholding_vat_applies: boolean;
  rc_number?: string | null;
  cac_verified?: boolean;
  cac_registered_name?: string | null;
}

export function useRegistration() {
  return useQuery({
    queryKey: ["taxProfile"],
    queryFn: async () => (await apiClient.get<{ registration: Registration }>("/tax/profile")).data,
    select: profile => profile.registration,
  });
}

export function CacRow({ registration }: { registration: Registration }) {
  const { cac_verified, cac_registered_name, rc_number } = registration;
  return (
    <div className="p-4">
      <p className="font-semibold">CAC registration · {cac_verified ? "Verified" : "Not confirmed"}</p>
      {(cac_registered_name || rc_number) && (
        <p className="mt-1 text-brand-textMuted">{[cac_registered_name, rc_number].filter(Boolean).join(" · ")}</p>
      )}
      <Link className={action} href="/dashboard/settings#verification">
        {cac_verified ? "View verification in Payments" : "Review CAC in Payments"}
      </Link>
    </div>
  );
}

export function Retry({ message, label, retry, busy }: {
  message: string; label: string; retry: () => void; busy: boolean;
}) {
  return (
    <div className="rounded-xl bg-white p-4">
      <p role="alert" className="text-red-800">{message}</p>
      <button className={action} type="button" disabled={busy} onClick={() => retry()}>{label}</button>
    </div>
  );
}
