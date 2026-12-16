"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { MessageCircle, ExternalLink } from "lucide-react";
import { toast } from "react-hot-toast";

import { Drawer } from "@/components/ui/drawer";
import { InvoiceCreateForm } from "@/features/invoices/invoice-create-form";
import { QuickSaleForm } from "@/features/invoices/quick-sale-form";
import { WhatsAppQuickCreate } from "@/features/dashboard/whatsapp-quick-create";
import type { AssistantInvoiceDraft } from "@/api/web-assistant";
import { BankDetailsRequiredGate } from "./bank-details-required-gate";

interface NewInvoiceContext {
  open: () => void;
  close: () => void;
  isOpen: boolean;
  openDraft: (draft: AssistantInvoiceDraft) => boolean;
  openQuickSale: () => boolean;
}

const Ctx = createContext<NewInvoiceContext | null>(null);

type DrawerTab = "invoice" | "quick-sale";

/**
 * Provider for the global "+ New Invoice" slide-over.
 *
 * Hosts a single instance of `<InvoiceCreateForm />` (billing a named
 * customer) and `<QuickSaleForm />` (an already-paid walk-in sale, no
 * customer required) behind a tab switch, in a right-anchored drawer so
 * either flow can be triggered from anywhere (top nav button, mobile
 * bottom-bar, "+" FAB, keyboard shortcut, etc.) without each page embedding
 * its own form.
 *
 * The invoice tab keeps a compact WhatsApp alternative without duplicating
 * the form's heading or promotional prompts.
 */
export function NewInvoiceProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>("invoice");
  const [initialDraft, setInitialDraft] = useState<AssistantInvoiceDraft | undefined>();
  const openRef = useRef(false);
  const handleClose = useCallback(() => {
    openRef.current = false;
    setOpen(false);
  }, []);

  const value = useMemo<NewInvoiceContext>(
    () => ({
      open: () => {
        if (!openRef.current) {
          setInitialDraft(undefined);
          setTab("invoice");
        }
        openRef.current = true;
        setOpen(true);
      },
      close: handleClose,
      isOpen: open,
      openDraft: (draft) => {
        if (openRef.current) return false;
        openRef.current = true;
        setInitialDraft(draft);
        setTab("invoice");
        setOpen(true);
        return true;
      },
      openQuickSale: () => {
        if (openRef.current) {
          toast.error("Finish or close your current invoice or sale before starting another.");
          return false;
        }
        openRef.current = true;
        setInitialDraft(undefined);
        setTab("quick-sale");
        setOpen(true);
        return true;
      },
    }),
    [open, handleClose],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Drawer
        open={open}
        onClose={handleClose}
        title={tab === "invoice" ? "Create invoice" : "Record a sale"}
        description={
          initialDraft
            ? "Review every detail. Nothing is created or sent until you submit the form."
            : tab === "invoice"
            ? "Request payment in naira. Add contact details to send the invoice, or save it to share yourself."
            : "Record money already received. Choose catalogue items to update stock and save a receipt."
        }
      >
        {/* Tab switch: bill a customer vs. record an already-paid walk-in sale */}
        {!initialDraft && <div className="mb-5 flex gap-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            aria-pressed={tab === "invoice"}
            onClick={() => setTab("invoice")}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition ${
              tab === "invoice"
                ? "bg-white text-brand-text shadow-sm"
                : "text-slate-500 hover:text-brand-text"
            }`}
          >
            Invoice a customer
          </button>
          <button
            type="button"
            aria-pressed={tab === "quick-sale"}
            onClick={() => setTab("quick-sale")}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition ${
              tab === "quick-sale"
                ? "bg-white text-brand-text shadow-sm"
                : "text-slate-500 hover:text-brand-text"
            }`}
          >
            Walk-in sale (paid)
          </button>
        </div>}

        <div hidden={tab !== "invoice"}>
          <BankDetailsRequiredGate>
            {!initialDraft && <WhatsAppQuickCreate>
              {({ onClick, href, target, rel }) => {
                const inner = (
                  <>
                    <MessageCircle className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span className="flex-1 text-sm font-medium text-emerald-900">
                      Prefer WhatsApp? Open the bot
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-emerald-600" />
                  </>
                );
                const cls =
                  "mb-4 flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-emerald-50";
                return href ? (
                  <a
                    href={href}
                    target={target}
                    rel={rel}
                    onClick={handleClose}
                    className={cls}
                  >
                    {inner}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClick();
                      handleClose();
                    }}
                    className={cls}
                  >
                    {inner}
                  </button>
                );
              }}
            </WhatsAppQuickCreate>}
              <InvoiceCreateForm initialDraft={initialDraft} embedded />
          </BankDetailsRequiredGate>
        </div>
        {!initialDraft && <div hidden={tab !== "quick-sale"}>
          <QuickSaleForm />
        </div>}
      </Drawer>
    </Ctx.Provider>
  );
}

export function useNewInvoiceDrawer(): NewInvoiceContext {
  const ctx = useContext(Ctx);
  if (!ctx) {
    // Fail soft so call-sites outside the dashboard layout don't crash;
    // the button simply becomes a no-op rather than throwing in render.
    return {
      open: () => {}, close: () => {}, isOpen: false, openDraft: () => false,
      openQuickSale: () => {
        toast.error("Sale entry is unavailable. Please reload your workspace.");
        return false;
      },
    };
  }
  return ctx;
}
