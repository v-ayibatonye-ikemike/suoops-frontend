"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard/stays", label: "Calendar" },
  { href: "/dashboard/stays/front-desk", label: "Front desk" },
  { href: "/dashboard/stays/rooms", label: "Rooms" },
  { href: "/dashboard/stays/register", label: "Guest register" },
  { href: "/dashboard/stays/units", label: "Prices & rooms" },
];

/** Tabs across the Stays pages (scrolls sideways on small screens). */
export function StaysNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Stays" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {LINKS.map((l) => {
        const current = pathname === l.href;
        return (
          <Link key={l.href} href={l.href} aria-current={current ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${current ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
