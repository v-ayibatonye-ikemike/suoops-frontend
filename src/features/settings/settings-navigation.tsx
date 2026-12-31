"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, BadgeCheck, Bell, Building2, ChevronRight, CreditCard, ImageIcon, Lock,
  Landmark, LogOut, MessageCircle, ShieldCheck, Trash2, User, Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { settingsDestination, settingsOwner } from "@/components/dashboard/settings-destination";
import { useLogout } from "@/features/auth/use-auth-session";

const groups = [
  { title: "Account", items: [
    { id: "profile", label: "Personal profile", icon: User },
    { id: "security", label: "Security & sign-in", icon: Lock },
    { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    { id: "notifications", label: "Notifications", icon: Bell },
  ] },
  { title: "Business", items: [
    { id: "business-profile", label: "Business name", icon: Building2 },
    { id: "logo", label: "Logo & cover", icon: ImageIcon },
    { id: "team", label: "Team", icon: Users },
  ] },
  { title: "Payments", items: [
    { id: "bank", label: "Bank account", icon: Landmark },
    { id: "online-payments", label: "Online payments", icon: CreditCard },
    { id: "verification", label: "Verification & limits", icon: BadgeCheck },
  ] },
  { title: "Privacy & access", items: [
    { id: "privacy", label: "AI & data privacy", icon: ShieldCheck },
    { id: "delete-account", label: "Delete account", icon: Trash2 },
  ] },
] as const;

export type SettingsScreen = typeof groups[number]["items"][number]["id"];
const items = groups.flatMap(({ items }) => [...items]);
const aliases: Record<string, SettingsScreen> = {
  account: "profile", phone: "whatsapp",
  business: "business-profile", "business-name": "business-profile", "business-type": "business-profile",
  "bank-details": "bank", "merchant-verification": "verification",
  advanced: "privacy", "ai-controls": "privacy",
};

interface Props {
  summaries: Partial<Record<SettingsScreen, string | null | undefined>>;
  children: (screen: SettingsScreen) => ReactNode;
}

const row = "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand-evergreen";

export function SettingsNavigation({ summaries, children }: Props) {
  const logout = useLogout();
  const router = useRouter();
  const [hash, setHash] = useState("");
  const [desktop, setDesktop] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<SettingsScreen | undefined>(undefined);
  const selected = items.find(item => item.id === (aliases[hash] ?? hash));
  const active = selected ?? (desktop ? items[0] : undefined);
  const owner = settingsOwner(hash);
  const personal = owner === "/dashboard/settings";
  const business = owner === "/dashboard/business";
  const title = personal ? "Settings" : business ? "My Business" : "Payments";

  useEffect(() => {
    const media = window.matchMedia?.("(min-width: 1024px)");
    const resize = () => setDesktop(Boolean(media?.matches));
    const sync = () => {
      const fragment = window.location.hash.slice(1);
      const destination = settingsDestination(fragment);
      if (destination) router.replace(destination);
      else setHash(fragment);
    };
    resize();
    sync();
    media?.addEventListener("change", resize);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      media?.removeEventListener("change", resize);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [router]);

  useEffect(() => {
    if (active) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: "start" });
    } else if (!active && previous.current) {
      document.getElementById(`settings-link-${previous.current}`)?.focus();
    }
    previous.current = active?.id;
  }, [active, hash]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 text-brand-text sm:px-6 lg:py-8">
      <h1 className={active && !desktop ? "sr-only" : "mb-5 text-2xl font-bold"}>{title}</h1>
      <div className={personal ? "grid items-start gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]" : "mx-auto max-w-3xl"}>
        {personal && (!active || desktop) && (
          <nav aria-label="Settings" className="space-y-5">
            {groups.filter(group => settingsOwner(group.items[0].id) === owner).map(group => (
              <section key={group.title}>
                <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-brand-textMuted">{group.title}</h2>
                <div className="divide-y divide-brand-border overflow-hidden rounded-xl border border-brand-border bg-white">
                  {group.items.map(({ id, label, icon: Icon }) => (
                    <a key={id} id={`settings-link-${id}`} href={`#${id}`}
                      aria-current={active?.id === id ? "page" : undefined}
                      aria-describedby={summaries[id] ? `summary-${id}` : undefined}
                      className={`${row} aria-[current=page]:bg-emerald-50 aria-[current=page]:text-brand-evergreen`}>
                      <Icon aria-hidden className="h-5 w-5 shrink-0 text-brand-jadeText" />
                      <span className="min-w-0 flex-1">
                        {label}
                        {summaries[id] && <span id={`summary-${id}`} aria-hidden className="block truncate text-xs font-normal text-brand-textMuted">{summaries[id]}</span>}
                      </span>
                      <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
                    </a>
                  ))}
                </div>
              </section>
            ))}
            <button type="button" onClick={logout} className={`${row} rounded-xl border border-brand-border bg-white text-rose-700`}>
              <LogOut aria-hidden className="h-5 w-5" /> Sign out
            </button>
          </nav>
        )}
        {active && (
          <section aria-labelledby="settings-heading" className="min-w-0">
            {(personal ? !desktop : active.id !== "online-payments") && <a href={personal ? "#" : business ? owner : "#online-payments"} className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-jadeText">
              <ArrowLeft aria-hidden className="h-4 w-4" /> Back to {personal ? "settings" : title}
            </a>}
            <h2 id="settings-heading" tabIndex={-1} ref={heading} className="mb-4 scroll-mt-36 text-xl font-semibold">{active.label}</h2>
            {children(active.id)}
          </section>
        )}
      </div>
    </div>
  );
}
