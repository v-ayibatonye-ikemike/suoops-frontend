import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getConfig } from "@/lib/config";
import { InvoiceClient } from "./invoice-client";
import type { components } from "@/api/types";

type InvoicePublic = components["schemas"]["InvoicePublicOut"];
type RouteParams = { invoiceId: string };
type RouteProps = { params: Promise<RouteParams>; searchParams: Promise<{ ref?: string | string[] }> };

export const dynamic = "force-dynamic";

async function fetchInvoice(invoiceId: string, apiBaseUrl: string): Promise<InvoicePublic | null> {
  const response = await fetch(`${apiBaseUrl}/public/invoices/${encodeURIComponent(invoiceId)}`, {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Unable to load invoice. Please try again later.");
  }

  return (await response.json()) as InvoicePublic;
}

export const metadata: Metadata = {
  title: "View invoice — SuoOps",
  description: "Review your invoice and payment status on SuoOps.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: { title: "SuoOps invoice", description: "Open your invoice to review the details." },
  twitter: { card: "summary", title: "SuoOps invoice" },
};

export default async function PayInvoicePage({ params, searchParams }: RouteProps) {
  const { invoiceId } = await params;
  const { ref } = await searchParams;
  const { apiBaseUrl } = getConfig();
  const invoice = await fetchInvoice(invoiceId, apiBaseUrl);

  if (!invoice) {
    notFound();
  }

  return <InvoiceClient key={invoiceId} initialInvoice={invoice} invoiceId={invoiceId}
    returning={Boolean(Array.isArray(ref) ? ref[0] : ref)} apiBaseUrl={apiBaseUrl} />;
}
