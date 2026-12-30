import { BedDouble, CalendarCheck, ClipboardList, ConciergeBell, PackagePlus, type LucideIcon } from "lucide-react";

import { visibleTools, type ToolUsage } from "@/features/business-niche/menu-tools";
import { defaultItemType, usesJobCards } from "@/features/business-niche/niches";
import { NEW_JOB_HREF } from "@/features/jobs/nav";

export interface NicheShortcut {
  label: string;
  href: string;
  Icon: LucideIcon;
}

export const ORDERS_HREF = "/dashboard/storefront/orders";

export type ShortcutUsage = Partial<ToolUsage> & { has_bookable_services?: boolean };

/** Service businesses (salons, photographers...) whose day runs on bookings. */
export function isBookingBusiness(usage: ShortcutUsage | undefined): boolean {
  const niche = usage?.business_niche;
  return Boolean((niche && defaultItemType(niche) === "service") || usage?.has_bookable_services);
}

/**
 * The one niche-specific action on the home page. It follows the same visible
 * tools as the menu, so it never links to a tool the business has hidden.
 */
export function nicheShortcut(usage: ShortcutUsage | undefined): NicheShortcut | null {
  if (!usage) return null;
  const tools = visibleTools(usage);
  const niche = usage.business_niche;
  const newJob = { label: "New job card", href: NEW_JOB_HREF, Icon: ClipboardList };
  if (tools.job_cards && (usesJobCards(niche) === "primary" || usage.has_job_cards)) return newJob;
  if (tools.stays) {
    return niche === "hotel"
      ? { label: "Front desk", href: "/dashboard/stays/front-desk", Icon: ConciergeBell }
      : { label: "Log a stay", href: "/dashboard/stays", Icon: BedDouble };
  }
  if (tools.board) return { label: "Log an order", href: ORDERS_HREF, Icon: PackagePlus };
  if (tools.job_cards) return newJob;
  if (isBookingBusiness(usage)) return { label: "Today's bookings", href: ORDERS_HREF, Icon: CalendarCheck };
  if (tools.deliveries || niche === "retail") return { label: "Log an order", href: ORDERS_HREF, Icon: PackagePlus };
  return null;
}
