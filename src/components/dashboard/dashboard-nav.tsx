"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDashboardRoute } from "./use-dashboard-route";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BedDouble,
  Bike,
  ListChecks,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Gift,
  HandCoins,
  Landmark,
  LifeBuoy,
  LogOut,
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

import { useLogout } from "@/features/auth/use-auth-session";
import { apiClient } from "@/api/client";
import { components } from "@/api/types.generated";
import { usesDeliveries, usesProductionBoard, usesStays } from "@/features/business-niche/niches";
import { JOBS_HREF, QUOTES_HREF, promoteJobCards, withJobCardsAt } from "@/features/jobs/nav";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import { WhatsAppQuickCreate } from "@/features/dashboard/whatsapp-quick-create";
import { SupportErrorBanner } from "@/features/support/support-error-banner";

type CurrentUser = components["schemas"]["UserOut"];

interface NavItem {
  href: string;
  label: string;
  Icon: typeof FileText;
  gate: "CASH_DASHBOARD" | "INVENTORY" | "TAX_REPORTS" | "INFLUENCER" | "STAYS" | "BOARD" | "DELIVERIES" | null;
}

const allNavItems: NavItem[] = [
  { href: "/dashboard/invoices", label: "Invoices", Icon: FileText, gate: null },
  { href: "/dashboard/inventory", label: "Inventory", Icon: Package, gate: "INVENTORY" },
  { href: "/dashboard/expenses", label: "Expenses", Icon: Receipt, gate: null },
  { href: "/dashboard/collections", label: "Collections", Icon: HandCoins, gate: null },
  { href: "/dashboard/analytics", label: "Insights", Icon: BarChart3, gate: "CASH_DASHBOARD" },
  { href: "/dashboard/tax", label: "Tax", Icon: Landmark, gate: "TAX_REPORTS" },
  { href: "/dashboard/business", label: "My Business", Icon: Building2, gate: null },
  { href: "/dashboard/storefront", label: "My Storefront", Icon: Store, gate: null },
  { href: "/dashboard/stays", label: "Stays", Icon: BedDouble, gate: "STAYS" },
  { href: "/dashboard/board", label: "Production board", Icon: ListChecks, gate: "BOARD" },
  { href: "/dashboard/deliveries", label: "Deliveries & cash", Icon: Bike, gate: "DELIVERIES" },
  { href: JOBS_HREF, label: "Job cards", Icon: ClipboardList, gate: null },
  { href: QUOTES_HREF, label: "Quotes", Icon: ClipboardCheck, gate: null },
  { href: "/dashboard/settings#online-payments", label: "Payments", Icon: CreditCard, gate: null },
  { href: "/dashboard/refer", label: "Refer a business", Icon: Gift, gate: null },
  { href: "/dashboard/earnings", label: "Earnings", Icon: TrendingUp, gate: "INFLUENCER" },
  { href: "/dashboard/settings", label: "Account settings", Icon: SettingsIcon, gate: null },
];

export function DashboardNav() {
  const { pathname, isActive } = useDashboardRoute();
  const logout = useLogout();
  const newInvoice = useNewInvoiceDrawer();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);

  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const response = await apiClient.get<CurrentUser>("/users/me");
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  // Close menu on outside click or Escape
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        moreRef.current.open = false;
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        if (moreRef.current?.open) {
          moreRef.current.open = false;
          moreRef.current.querySelector("summary")?.focus();
        }
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Close menu when route changes
  useEffect(() => {
    setMenuOpen(false);
    if (moreRef.current) moreRef.current.open = false;
  }, [pathname]);

  // Global ⌘N / Ctrl+N → open new invoice drawer (Mac & Windows users alike)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        newInvoice.open();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [newInvoice]);

  const { data: usage } = useFeatureUsage();
  const showStays = usage?.has_stays === true || usesStays(usage?.business_niche);
  const showBoard = usage?.has_board_card === true || (usage?.storefront_orders_count ?? 0) > 0
    || usesProductionBoard(usage?.business_niche);
  const showDeliveries = usage?.has_cod === true || usage?.has_dispatch_merchant === true
    || usage?.has_rider_link === true || usesDeliveries(usage?.business_niche);

  const initial = (user?.name || user?.email || "U").trim().charAt(0).toUpperCase();

  // Filter nav items: feature gates are all free now; only INFLUENCER is gated.
  const navItems = withJobCardsAt(allNavItems.filter((item) => {
    if (item.gate === "INFLUENCER") return user?.is_influencer === true;
    if (item.gate === "STAYS") return showStays;
    if (item.gate === "BOARD") return showBoard;
    if (item.gate === "DELIVERIES") return showDeliveries;
    return true;
  }), promoteJobCards(usage), 1);

  const current = navItems.slice(3).find(item => isActive(item.href));

  return (
    <nav className="sticky top-0 z-30 border-b border-brand-teal/30 bg-brand-evergreen text-white shadow-sm">
      <SupportErrorBanner />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand + desktop nav */}
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" aria-label="SuoOps dashboard" className="flex shrink-0 items-center gap-2">
            <Image src="/icon.png" alt="SuoOps" width={36} height={36}
              className="h-9 w-9 shrink-0 rounded-xl object-contain" priority />
            <span className="hidden text-lg font-semibold tracking-tight min-[375px]:inline md:hidden xl:inline">SuoOps</span>
          </Link>

          {/* Desktop tabs — hidden on small screens (mobile uses bottom bar) */}
          <div className="hidden items-center gap-1 lg:flex">
            {navItems.slice(0, 3).map(({ href, label, Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-brand-teal text-white shadow-sm"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
            <details ref={moreRef} className="relative">
              <summary className={`cursor-pointer rounded-lg px-3 py-3 text-sm font-medium ${current ? "bg-white/15 text-white" : "text-white/90 hover:bg-white/10"}`}>
                {current ? current.label : "More"}
              </summary>
              <div className="absolute left-0 z-50 mt-2 max-h-[75dvh] w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 text-slate-800 shadow-xl">
                {navItems.slice(3).map(({ href, label, Icon }) => (
                  <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined}
                    onNavigate={(event) => {
                      if (pathname === "/dashboard/settings" && href.startsWith(pathname)) {
                        event.preventDefault();
                        window.location.hash = href.split("#")[1] ?? "";
                      }
                    }}
                    onClick={() => { if (moreRef.current) moreRef.current.open = false; }}
                    className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100 aria-[current=page]:bg-emerald-50 aria-[current=page]:font-semibold aria-[current=page]:text-emerald-900">
                    <Icon className="h-4 w-4" aria-hidden />
                    {label}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </div>

        {/* Right cluster: WhatsApp primary CTA + web fallback + profile */}
        <div className="flex shrink-0 items-center gap-1 lg:gap-2">
          <div id="dashboard-assistant-slot" className="flex" />
          <Link href="/dashboard/support" aria-label="Help & tickets"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2">
            <LifeBuoy className="h-4 w-4" aria-hidden />
            <span className="hidden xl:inline">Help</span>
          </Link>
          <WhatsAppQuickCreate>
            {({ onClick, href, target, rel }) => {
              const cls =
                "hidden items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:inline-flex";
              return href ? (
                <a href={href} target={target} rel={rel} className={cls} title="Create on WhatsApp">
                  <MessageCircle className="h-4 w-4" />
                  <span className="hidden xl:inline">WhatsApp</span>
                </a>
              ) : (
                <button type="button" onClick={onClick} className={cls} title="Create on WhatsApp">
                  <MessageCircle className="h-4 w-4" />
                  <span className="hidden xl:inline">WhatsApp</span>
                </button>
              );
            }}
          </WhatsAppQuickCreate>
          <button
            type="button"
            onClick={() => newInvoice.open()}
            className="hidden items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-2.5 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white sm:inline-flex"
            title="Create with web form (⌘N)"
            aria-label="Create with web form"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden lg:inline">New invoice</span>
          </button>
          {/* Mobile: icon-only WhatsApp; the bottom bar's "+" handles the chooser */}
          <WhatsAppQuickCreate>
            {({ onClick, href, target, rel }) => {
              const cls =
                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-emerald-700 p-2 text-white shadow-sm transition hover:bg-emerald-800 sm:hidden";
              return href ? (
                <a href={href} target={target} rel={rel} aria-label="Create on WhatsApp" className={cls}>
                  <MessageCircle className="h-5 w-5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onClick}
                  aria-label="Create on WhatsApp"
                  className={cls}
                >
                  <MessageCircle className="h-5 w-5" />
                </button>
              );
            }}
          </WhatsAppQuickCreate>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-label="Account menu"
              aria-expanded={menuOpen}
              className="flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-2 py-1 text-sm font-semibold text-white transition hover:bg-white/10 sm:px-2.5 sm:py-1.5"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-jade text-xs font-bold uppercase">
                {initial}
              </span>
              <span className="hidden max-w-24 truncate xl:inline">
                {user?.name || "Account"}
              </span>
              <ChevronDown className={`h-4 w-4 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              >
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user?.name || "Your account"}
                  </p>
                  {user?.email && (
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  )}
                </div>
                <Link
                  href="/dashboard/settings"
                  role="menuitem"
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <SettingsIcon className="h-4 w-4 text-slate-500" />
                  Settings
                </Link>
                <Link
                  href="/dashboard/billing/purchase"
                  role="menuitem"
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Wallet className="h-4 w-4 text-slate-500" />
                  Wallet &amp; billing
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
