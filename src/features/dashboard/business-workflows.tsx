"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import type { Invoice, PaginatedResponse } from "@/features/invoices/use-invoices";
import { useNewInvoiceDrawer } from "./new-invoice-provider";
import { WhatsAppQuickCreate } from "./whatsapp-quick-create";

const workflows = {
  branding: [
    { id: "upload-logo", href: "/dashboard/settings#logo", title: "Upload your business logo", detail: "Choose your business logo and save it. If you've already uploaded it, use the saved logo." },
    { id: "review-logo", href: "/dashboard/settings#logo", title: "Review your saved logo", detail: "Check the saved logo below. It will appear on new invoice PDFs." },
  ],
  whatsapp: [
    { id: "whatsapp-invoice", href: "/dashboard", title: "Create an invoice in WhatsApp", detail: "Open WhatsApp and send your sale details. Then review the invoice SuoOps saved." },
    { id: "review-invoice", href: "/dashboard/invoices", title: "Find your WhatsApp invoice on the web", detail: "Open the invoice you just created to check its amount and delivery details." },
  ],
  expenses: [
    { id: "save-expense", href: "/dashboard/expenses", title: "Record a business expense", detail: "Add a real business expense with an amount, date, and category, then save it." },
    { id: "review-insights", href: "/dashboard/analytics", title: "See how expenses affect your cash position", detail: "Choose the period covering your expense and compare cash in and cash out." },
  ],
  insights: [
    { id: "review-insights", href: "/dashboard/analytics", title: "Review your business performance", detail: "Select a period and review sales, expenses, and outstanding invoices." },
  ],
  tax: [
    { id: "save-tax-profile", href: "/dashboard/tax/profile", title: "Review your tax profile", detail: "Check your business type and VAT status. Save any changes or confirm your existing details. This does not file a return." },
    { id: "review-tax-report", href: "/dashboard/tax#tax-report", title: "Review a tax reporting period", detail: "Choose a period and check that the sales and expenses shown match your records." },
    { id: "download-tax-report", href: "/dashboard/tax#tax-report", title: "Download your tax report", detail: "Use Download and confirm only if the records are accurate. Keep the PDF for your records or adviser." },
  ],
  inventory: [
    { id: "save-product", href: "/dashboard/inventory", title: "Add an item to inventory", detail: "Add a real product or service with a price and, for a product, its stock quantity." },
    { id: "use-product", href: "/dashboard", title: "Use the item on an invoice", detail: "Open the web invoice form and pick your item from inventory. You don't need to send an invoice to complete this step." },
  ],
  payments: [
    { id: "enable-payments", href: "/dashboard/settings#online-payments", title: "Enable online payments", detail: "Review the bank and checkout requirements, then enable payments if they suit your business." },
  ],
  storefront: [
    { id: "publish-shop", href: "/dashboard/storefront", title: "Publish your storefront", detail: "Complete the shop details, add a priced item with a description and photo, then enable your storefront. You can share your link without appearing in search." },
    { id: "copy-shop", href: "/dashboard/storefront", title: "Copy your storefront link", detail: "Share your link or QR on social media. With online payments off, review invoice requests in Customer orders." },
  ],
  team: [
    { id: "invite-team", href: "/dashboard/settings#team", title: "Invite your team", detail: "Create a team if needed and send an invitation to a colleague who helps run the business." },
  ],
} as const;

export type Workflow = keyof typeof workflows;
type Step = (typeof workflows)[Workflow][number]["id"];
type Progress = { workflow: Workflow; index: number; startedAt: number; invoiceId?: string; productId?: number };
type WorkflowInvoice = Invoice & { channel?: string | null };

const WorkflowContext = createContext<{
  start: (workflow: Workflow) => void;
  complete: (step: Step, entityId?: string | number) => void;
  activeStep?: Step;
  reviewInvoiceId?: string;
  panel?: ReactNode;
}>({ start: () => {}, complete: () => {} });

export function useBusinessWorkflow() {
  return useContext(WorkflowContext);
}

export function BusinessWorkflowPanel() {
  return useBusinessWorkflow().panel;
}

function OpenInvoiceStep() {
  const newInvoice = useNewInvoiceDrawer();
  return (
    <button type="button" onClick={newInvoice.open} className="font-semibold underline">
      Open web invoice form
    </button>
  );
}

export function BusinessWorkflowProvider({ children }: { children: ReactNode }) {
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<{ id: number }>("/users/me")).data,
    staleTime: 60_000,
  });
  return user?.id
    ? <MerchantWorkflow key={user.id} userId={user.id}>{children}</MerchantWorkflow>
    : children;
}

function MerchantWorkflow({ userId, children }: { userId: number; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const key = `business-workflow:${userId}`;
  const [progress, setProgress] = useState<Progress | null>(null);
  const latestProgress = useRef<Progress | null>(null);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved && typeof saved === "object" && "workflow" in saved && typeof saved.workflow === "string"
        && Object.hasOwn(workflows, saved.workflow) && "index" in saved && typeof saved.index === "number"
        && Number.isInteger(saved.index) && saved.index >= 0
        && "startedAt" in saved && typeof saved.startedAt === "number") {
        const restored = saved as Progress;
        if (restored.index <= workflows[restored.workflow].length) {
          latestProgress.current = restored;
          setProgress(restored);
        }
      }
    } catch (error) {
      console.warn("Could not resume the business walkthrough", error);
    }
  }, [key]);

  const save = (next: Progress | null) => {
    latestProgress.current = next;
    setProgress(next);
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch (error) {
      console.warn("Could not save the business walkthrough", error);
    }
  };
  const steps = progress ? workflows[progress.workflow] : null;
  const current = progress && steps ? steps[progress.index] : undefined;
  const awaitingWhatsApp = current?.id === "whatsapp-invoice";
  const { data: whatsappInvoice, isError: whatsappError, refetch } = useQuery({
    queryKey: ["businessWorkflowWhatsAppInvoice", userId, progress?.startedAt],
    enabled: awaitingWhatsApp && Boolean(progress),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<WorkflowInvoice>>("/invoices/", {
        params: { invoice_type: "revenue", limit: 50 },
      });
      return data.items.find((invoice) =>
        invoice.channel === "whatsapp" && Date.parse(invoice.created_at ?? "") >= (progress?.startedAt ?? Infinity)
      )?.invoice_id ?? null;
    },
    refetchInterval: 10_000,
  });

  function goTo(destination: string) {
    const [path, hash] = destination.split("#");
    if (path !== pathname) router.push(destination);
    else if (hash) window.location.hash = hash;
  }

  function complete(step: Step, entityId?: string | number) {
    if (!progress || latestProgress.current !== progress || current?.id !== step) return;
    if (step === "whatsapp-invoice" && typeof entityId !== "string") return;
    if (step === "review-invoice" && (!progress.invoiceId || entityId !== progress.invoiceId)) return;
    if (step === "save-product" && typeof entityId !== "number") return;
    if (step === "use-product" && (progress.productId === undefined || entityId !== progress.productId)) return;
    const nextIndex = progress.index + 1;
    const next = { ...progress, index: nextIndex };
    if (step === "whatsapp-invoice" && typeof entityId === "string") next.invoiceId = entityId;
    if (step === "save-product" && typeof entityId === "number") next.productId = entityId;
    save(next);
    const nextHref = step === "whatsapp-invoice" && next.invoiceId
      ? `/dashboard/invoices/${encodeURIComponent(next.invoiceId)}`
      : steps?.[nextIndex]?.href;
    if (nextHref && nextHref !== current.href) goTo(nextHref);
  }

  const href = current?.id === "review-invoice" && progress?.invoiceId
    ? `/dashboard/invoices/${encodeURIComponent(progress.invoiceId)}`
    : current?.href;

  const panel = progress && steps && (
    <aside aria-label="Business walkthrough" className="mx-auto my-4 max-w-7xl rounded-xl border border-brand-border bg-white p-4">
      <div aria-live="polite">
        <p className="text-xs font-semibold uppercase text-brand-jadeText">
          {current ? `Step ${progress.index + 1} of ${steps.length}` : "Walkthrough complete"}
        </p>
        <h2 className="font-semibold text-brand-text">{current?.title ?? "You're done"}</h2>
        <p className="text-sm text-brand-textMuted">{current?.detail ?? "Choose another walkthrough whenever you're ready."}</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
        {href && (pathname === href.split("#")[0] ? (
          href.includes("#") && <a href={href} className="font-semibold text-brand-jadeText underline">Go to this step</a>
        ) : (
          <Link href={href} className="font-semibold text-brand-jadeText underline">Go to this step</Link>
        ))}
        {awaitingWhatsApp && !whatsappInvoice && (
          <WhatsAppQuickCreate>
            {({ onClick, href, target, rel }) => href
              ? <a href={href} target={target} rel={rel} className="font-semibold underline">Open WhatsApp</a>
              : <button type="button" onClick={onClick} className="font-semibold underline">Open WhatsApp</button>}
          </WhatsAppQuickCreate>
        )}
        {awaitingWhatsApp && (whatsappInvoice ? (
          <button type="button" onClick={() => complete("whatsapp-invoice", whatsappInvoice)} className="underline">
            Review saved invoice
          </button>
        ) : (
          <button type="button" onClick={() => void refetch()} className="underline">Check for my invoice</button>
        ))}
        {current?.id === "use-product" && <OpenInvoiceStep />}
        {current?.id === "publish-shop" && (
          <Link href="/dashboard/inventory" className="font-semibold text-brand-jadeText underline">Open inventory to add a shop item</Link>
        )}
        <button type="button" onClick={() => save(null)} className="underline">
          {current ? "Exit walkthrough" : "Done"}
        </button>
      </div>
      {awaitingWhatsApp && whatsappError && <p role="alert" className="text-sm text-rose-700">Could not check for an invoice. Try again.</p>}
    </aside>
  );

  return (
    <WorkflowContext.Provider value={{
      activeStep: current?.id,
      reviewInvoiceId: current?.id === "review-invoice" ? progress?.invoiceId : undefined,
      start: (workflow) => {
        if (progress?.workflow === workflow && href) {
          goTo(href);
          return;
        }
        save({ workflow, index: 0, startedAt: Date.now() });
        goTo(workflows[workflow][0].href);
      },
      complete,
      panel,
    }}>
      {children}
    </WorkflowContext.Provider>
  );
}
