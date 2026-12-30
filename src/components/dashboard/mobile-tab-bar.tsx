"use client";

import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import Link from "next/link";
import { useDashboardRoute } from "./use-dashboard-route";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BedDouble,
  Bike,
  ListChecks,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Gift,
  HandCoins,
  Landmark,
  Menu as MenuIcon,
  MessageCircle,
  Package,
  Plus,
  Receipt,
  Settings as SettingsIcon,
  Store,
  Building2, CreditCard,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { apiClient } from "@/api/client";
import { components } from "@/api/types.generated";
import { usesDeliveries, usesProductionBoard, usesStays } from "@/features/business-niche/niches";
import { JOBS_HREF, NEW_JOB_HREF, QUOTES_HREF, promoteJobCards, showNewJobShortcut, withJobCardsAt } from "@/features/jobs/nav";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import { WhatsAppQuickCreate } from "@/features/dashboard/whatsapp-quick-create";

type CurrentUser = components["schemas"]["UserOut"];

interface TabItem {
  href: string;
  label: string;
  Icon: typeof FileText;
  gate: "CASH_DASHBOARD" | "INVENTORY" | "TAX_REPORTS" | "INFLUENCER" | "STAYS" | "BOARD" | "DELIVERIES" | null;
  description?: string;
  section?: "sell" | "understand" | "account";
}

const PRIMARY_TABS: TabItem[] = [
  { href: "/dashboard/invoices", label: "Invoices", Icon: FileText, gate: null },
  { href: "/dashboard/inventory", label: "Inventory", Icon: Package, gate: "INVENTORY" },
  { href: "/dashboard/expenses", label: "Expenses", Icon: Receipt, gate: null },
];

const MORE_TABS: TabItem[] = [
  {
    href: "/dashboard/collections",
    label: "Collections",
    description: "Review and send respectful payment reminders",
    Icon: HandCoins,
    gate: null,
    section: "sell",
  },
  {
    href: "/dashboard/business",
    label: "My Business",
    description: "Business name, branding and team",
    Icon: Building2, gate: null, section: "sell",
  },
  {
    href: "/dashboard/storefront",
    label: "My Storefront",
    description: "Manage your shop, products and orders",
    Icon: Store,
    gate: null,
    section: "sell",
  },
  {
    href: "/dashboard/stays",
    label: "Stays",
    description: "Bookings calendar, check-ins and caution fees",
    Icon: BedDouble,
    gate: "STAYS",
    section: "sell",
  },
  {
    href: "/dashboard/board",
    label: "Production board",
    description: "Jobs by due date, at-risk alerts and who is on each",
    Icon: ListChecks,
    gate: "BOARD",
    section: "sell",
  },
  {
    href: "/dashboard/deliveries",
    label: "Deliveries & cash",
    description: "Cash on delivery, rider hand-over and merchant statements",
    Icon: Bike,
    gate: "DELIVERIES",
    section: "sell",
  },
  {
    href: JOBS_HREF,
    label: "Job cards",
    description: "Items customers left with you: tag, stage and status link",
    Icon: ClipboardList,
    gate: null,
    section: "sell",
  },
  {
    href: QUOTES_HREF,
    label: "Quotes",
    description: "Price the work, get approval, then invoice in one tap",
    Icon: ClipboardCheck,
    gate: null,
    section: "sell",
  },
  {
    href: "/dashboard/billing/purchase",
    label: "Wallet & billing",
    description: "Top up and view your SuoOps billing",
    Icon: Wallet,
    gate: null,
    section: "sell",
  },
  {
    href: "/dashboard/analytics",
    label: "Insights",
    description: "Understand sales and business performance",
    Icon: BarChart3,
    gate: "CASH_DASHBOARD",
    section: "understand",
  },
  {
    href: "/dashboard/tax",
    label: "Tax",
    description: "Review reports and tax readiness",
    Icon: Landmark,
    gate: "TAX_REPORTS",
    section: "understand",
  },
  {
    href: "/dashboard/earnings",
    label: "Earnings",
    description: "Activation bonuses and invoice fee share",
    Icon: TrendingUp,
    gate: "INFLUENCER",
    section: "understand",
  },
  {
    href: "/dashboard/refer",
    label: "Refer a business",
    description: "You both get ₦250 invoice credit",
    Icon: Gift,
    gate: null,
    section: "account",
  },
  {
    href: "/dashboard/settings#online-payments",
    label: "Payments",
    description: "Bank account, verification and online checkout",
    Icon: CreditCard, gate: null, section: "account",
  },
  {
    href: "/dashboard/settings",
    label: "Account settings",
    description: "Profile, notifications, privacy and sign-in",
    Icon: SettingsIcon,
    gate: null,
    section: "account",
  },
];

/**
 * Mobile-only bottom tab bar.
 *
 * Phones are the dominant device for our SMB users, so we mirror the
 * top-down navigation pattern they already use in WhatsApp / banking apps:
 * a fixed bar pinned to the bottom with the most-used destinations,
 * a centered "+" action, and a "More" sheet that catches the long tail.
 */
export function MobileTabBar() {
  const { isActive, pathname } = useDashboardRoute();
  const newInvoice = useNewInvoiceDrawer();
  const [moreOpen, setMoreOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia?.("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (wide?.matches) {
        setMoreOpen(false);
        setCreateOpen(false);
      }
    };
    wide?.addEventListener("change", closeOnDesktop);
    return () => wide?.removeEventListener("change", closeOnDesktop);
  }, []);

  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const response = await apiClient.get<CurrentUser>("/users/me");
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const tabsToShow = PRIMARY_TABS.filter(
    (t) => t.gate !== "INFLUENCER" || Boolean(user?.is_influencer),
  );

  const { data: usage } = useFeatureUsage();
  const showStays = usage?.has_stays === true || usesStays(usage?.business_niche);
  const showBoard = usage?.has_board_card === true || (usage?.storefront_orders_count ?? 0) > 0
    || usesProductionBoard(usage?.business_niche);
  const showDeliveries = usage?.has_cod === true || usage?.has_dispatch_merchant === true
    || usage?.has_rider_link === true || usesDeliveries(usage?.business_niche);
  const moreTabsToShow = withJobCardsAt(MORE_TABS.filter(
    (t) => (t.gate !== "INFLUENCER" || Boolean(user?.is_influencer)) && (t.gate !== "STAYS" || showStays)
      && (t.gate !== "BOARD" || showBoard) && (t.gate !== "DELIVERIES" || showDeliveries),
  ), promoteJobCards(usage), 0);
  const newJobShortcut = showNewJobShortcut(usage);
  const moreSections = [
    { id: "sell", label: "Sell & get paid" },
    { id: "understand", label: "Understand your business" },
    { id: "account", label: "Account" },
  ] as const;

  // Render only on small screens
  return (
    <>
      {/* Spacer so floating bar doesn't cover content */}
      <div aria-hidden className="h-[calc(6rem+env(safe-area-inset-bottom))] lg:hidden" />

      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgba(15,118,110,0.06)] lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid grid-cols-5 items-end">
          {tabsToShow.slice(0, 2).map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center gap-1 px-1 py-2 text-xs font-medium transition ${
                    active ? "bg-emerald-50 text-emerald-900" : "text-slate-600"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "text-brand-jade" : ""}`} />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}

          {/* Centered "+" action */}
          <li>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              aria-label="Create invoice or receipt"
              aria-haspopup="dialog"
              aria-expanded={createOpen}
              className="-mt-6 mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-jade text-white shadow-lg ring-4 ring-white transition active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </li>

          {tabsToShow.slice(2).map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center gap-1 px-1 py-2 text-xs font-medium transition ${
                    active ? "bg-emerald-50 text-emerald-900" : "text-slate-600"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "text-brand-jade" : ""}`} />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={`flex min-h-12 w-full flex-col items-center gap-1 px-1 py-2 text-xs font-medium ${moreTabsToShow.some(item => isActive(item.href)) ? "bg-emerald-50 text-emerald-900" : "text-slate-600"}`}
            >
              <MenuIcon className="h-5 w-5" />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* "More" sheet */}
      {moreOpen && (
        <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title="More" size="max-w-lg">
            <div className="space-y-4">
              {moreSections.map((section) => {
                const items = moreTabsToShow.filter((item) => item.section === section.id);
                if (!items.length) return null;
                return (
                  <section key={section.id} aria-labelledby={`more-${section.id}`}>
                    <p
                      id={`more-${section.id}`}
                      className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      {section.label}
                    </p>
                    <ul className="divide-y divide-slate-100">
                      {items.map(({ href, label, description, Icon }) => (
                        <li key={href}>
                          <Link
                            href={href}
                            onClick={() => setMoreOpen(false)}
                            onNavigate={(event) => {
                              if (pathname === "/dashboard/settings" && href.startsWith(pathname)) {
                                event.preventDefault();
                                window.location.hash = href.split("#")[1] ?? "";
                              }
                            }}
                            aria-current={isActive(href) ? "page" : undefined}
                            className="flex items-center gap-3 rounded-lg px-2 py-3 transition active:bg-slate-50 aria-[current=page]:bg-emerald-50"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-brand-jade">
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-slate-800">
                                {label}
                              </span>
                              <span className="block text-xs leading-snug text-slate-500">
                                {description}
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
        </Drawer>
      )}

      {/* Keep already-paid sales separate from invoices that still need payment. */}
      {createOpen && (
        <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Invoice or receipt" size="max-w-md">
            <div className="space-y-2">
              <button type="button" onClick={() => {
                setCreateOpen(false);
                newInvoice.openQuickSale();
              }} className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left">
                <Receipt className="h-6 w-6 shrink-0 text-brand-jade" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">Record a paid sale</span>
                  <span className="mt-0.5 block text-xs text-slate-500">For money already received, not an unpaid order</span>
                </span>
              </button>
              <WhatsAppQuickCreate>
                {({ onClick, href, target, rel }) => {
                  const inner = (
                    <>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-slate-900">
                          Create on WhatsApp
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          Recommended — text the bot, done in seconds
                        </span>
                      </span>
                    </>
                  );
                  const cls =
                    "flex w-full items-center gap-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3 text-left transition active:bg-emerald-100";
                  return href ? (
                    <a
                      href={href}
                      target={target}
                      rel={rel}
                      onClick={() => setCreateOpen(false)}
                      className={cls}
                    >
                      {inner}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClick();
                        setCreateOpen(false);
                      }}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                }}
              </WhatsAppQuickCreate>
              {newJobShortcut && (
                <Link
                  href={NEW_JOB_HREF}
                  onClick={() => setCreateOpen(false)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition active:bg-slate-50"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-slate-900">New job card</span>
                    <span className="mt-0.5 block text-xs text-slate-500">Log a car, phone or item a customer left with you</span>
                  </span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setCreateOpen(false);
                  newInvoice.open();
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition active:bg-slate-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    Use the web form
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Fill in customer details by hand
                  </span>
                </span>
              </button>
            </div>
        </Drawer>
      )}
    </>
  );
}
