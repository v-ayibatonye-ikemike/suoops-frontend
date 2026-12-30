"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Building2, ChevronRight, Circle, CreditCard, ImageIcon, Link2, Package, Receipt, Repeat, Store, Ticket, Truck, Users, UsersRound } from "lucide-react";
import { apiClient } from "@/api/client";
import { getBankDetails } from "@/api/bank-details";
import { getMerchantVerification } from "@/api/merchant-verification";
import { getStorefront } from "@/api/payments-storefront";

type Brand = { business_name?: string | null; logo_url?: string | null; storefront_cover_url?: string | null };
type Row = [string, string, typeof Store];
const settings = "/dashboard/settings#";
const businessRows: Row[] = [
  ["Business information", settings + "business-profile", Building2],
  ["Logo & branding", settings + "logo", ImageIcon],
  ["Team members", settings + "team", Users],
];

function Menu({ rows }: { rows: Row[] }) {
  return <div className="divide-y divide-brand-border rounded-2xl border border-brand-border bg-white">
    {rows.map(([label, href, Icon]) => (
      <Link key={label} href={href} className="flex min-h-14 items-center gap-3 rounded-xl px-4 py-3 font-medium hover:bg-emerald-50">
        <Icon aria-hidden className="h-5 w-5 shrink-0 text-brand-jadeText" />
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
      </Link>
    ))}
  </div>;
}

export function BrandPreview({ label, fallback, manual }: { label: string; fallback?: string | null; manual?: boolean }) {
  const user = useQuery({ queryKey: ["currentUser"], queryFn: async () => (await apiClient.get<Brand>("/users/me")).data });
  const name = fallback || user.data?.business_name || "Your business";
  const plain = manual && !user.data?.storefront_cover_url;
  return <div className={`relative isolate overflow-hidden rounded-2xl ${plain ? "border bg-white text-slate-950" : "bg-brand-evergreen text-white"}`}>
    {user.data?.storefront_cover_url && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={user.data.storefront_cover_url} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
    )}
    <div className={`flex gap-4 px-4 pb-5 ${plain ? "items-center pt-5" : "items-end bg-gradient-to-t from-black/85 to-transparent pt-16"}`}>
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-2xl font-bold text-brand-evergreen">
        {user.data?.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.data.logo_url} alt="" className="h-16 w-16 object-contain" />
        ) : name[0]?.toUpperCase()}
      </div>
      <div className="min-w-0"><p className="break-words text-xl font-bold">{name}</p><p className="mt-1 text-sm">{label}</p></div>
    </div>
    {user.isError && <button className="min-h-11 px-4 underline" onClick={() => void user.refetch()}>Retry loading branding</button>}
  </div>;
}

export function BusinessHub() {
  const verification = useQuery({ queryKey: ["merchantVerification"], queryFn: getMerchantVerification, retry: false });
  const bank = useQuery({ queryKey: ["bankDetails"], queryFn: getBankDetails, retry: false });
  const shop = useQuery({ queryKey: ["storefrontStatus"], queryFn: getStorefront, retry: false });
  const data = verification.data;
  const name = data?.profile_business || bank.data?.business_name;
  const required: [string, string, boolean][] = [
    ["Business information", "business-profile", Boolean(name?.trim())],
    ["Business logo", "logo", Boolean(shop.data?.has_logo)],
    ["Bank account", "bank", Boolean(bank.data?.is_configured)],
  ];
  const done = required.filter(([, , checked]) => checked).length;
  const queries = [verification, bank, shop];
  const tier = data?.tier === "business" ? "Business verified" : data?.tier === "identity" ? "Identity verified" : data?.tier === "basic" ? "Basic account" : "Account level unavailable";
  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 text-brand-text">
    <h1 className="text-2xl font-bold">My Business</h1>
    <BrandPreview label={tier} fallback={name} />
    {data && data.tier !== "business" && <Link className="flex min-h-12 items-center justify-between rounded-xl bg-emerald-50 p-4 text-sm font-medium" href={settings + "verification"}>
      {data.provider_review ? "Identity submitted · Review required" : data.business_payout_pending
        ? "Complete business verification for payouts" : data.tier === "identity"
          ? "Verify a registered business (optional)" : "Explore identity and business verification (optional)"} <ChevronRight aria-hidden className="h-4 w-4" />
    </Link>}
    {queries.some(q => q.isError) ? <p role="alert">Could not confirm all setup steps. <button className="min-h-11 underline" onClick={() => queries.filter(q => q.isError).forEach(q => void q.refetch())}>Retry</button></p>
      : queries.some(q => q.isLoading) ? <p role="status">Checking setup…</p>
      : done < required.length && <section className="rounded-2xl bg-white p-4">
        <h2 className="font-semibold">Complete your business setup · {done}/{required.length}</h2>
        <progress className="my-2 h-2 w-full accent-emerald-700" value={done} max={required.length} aria-label="Business setup" />
        {required.filter(([, , checked]) => !checked).map(([text, hash]) => <Link key={text} href={settings + hash} className="flex min-h-12 items-center gap-3 text-sm">
          <Circle className="h-5 w-5 text-slate-400" aria-label="Incomplete" />
          {text}<ChevronRight aria-hidden className="ml-auto h-4 w-4" />
        </Link>)}
      </section>}
    <h2 className="text-lg font-semibold">Manage business</h2>
    <Menu rows={businessRows.filter(([, href]) => queries.some(q => q.isError || q.isLoading)
      || !required.some(([, hash, checked]) => !checked && href === settings + hash))} />
  </main>;
}

export function StoreManagement({ live }: { live: boolean }) {
  const rows: Row[] = [
    ["Products & inventory", "/dashboard/inventory", Package],
    ["Customer orders", "/dashboard/storefront/orders", Receipt],
    ["Event tickets", "/dashboard/storefront/tickets", Ticket],
    ["Group orders", "/dashboard/storefront/groups", UsersRound],
    ["Repeat orders", "/dashboard/storefront/repeats", Repeat],
    ["Store appearance", settings + "logo", ImageIcon],
    ["Store information", "#storefront-details", Store],
    ["Social & contact links", "#store-links", Link2],
    ["Delivery & pickup", "#delivery", Truck],
    ["Payment settings", settings + "online-payments", CreditCard],
    ["Store visibility", "#visibility", BadgeCheck],
  ];
  return <>
    {live && <Link href="/dashboard/analytics" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-jadeText underline">View store performance in Insights</Link>}
    <h3 className="mb-2 mt-5 font-semibold">Manage store</h3>
    <Menu rows={rows} />
  </>;
}
