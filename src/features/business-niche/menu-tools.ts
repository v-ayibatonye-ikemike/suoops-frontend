import { MENU_TOOLS, nicheTools, type MenuTool } from "./niches";
import type { FeatureUsage } from "@/features/next-steps/registry";

export { MENU_TOOLS, type MenuTool };

export const MENU_TOOL_INFO: Record<MenuTool, { label: string; description: string }> = {
  stays: { label: "Stays", description: "Rooms, bookings calendar and front desk" },
  job_cards: { label: "Job cards", description: "Items customers leave with you for repair or cleaning" },
  quotes: { label: "Quotes", description: "Price the work and get approval before you start" },
  board: { label: "Production board", description: "Orders by due date for made-to-order work" },
  deliveries: { label: "Deliveries & cash", description: "Cash on delivery and rider hand-over" },
};

export type ToolUsage = Pick<
  FeatureUsage,
  | "business_niche"
  | "has_stays"
  | "has_board_card"
  | "has_cod"
  | "has_dispatch_merchant"
  | "has_rider_link"
  | "has_job_cards"
  | "has_quotes"
  | "menu_tools"
>;

export type ToolFlags = Record<MenuTool, boolean>;

const flags = (pick: (tool: MenuTool) => boolean): ToolFlags =>
  Object.fromEntries(MENU_TOOLS.map((tool) => [tool, pick(tool)])) as ToolFlags;

/** Tools the business already has records in; these always stay in the menu. */
export function toolsInUse(usage: Partial<ToolUsage> | undefined): ToolFlags {
  return {
    stays: usage?.has_stays === true,
    job_cards: usage?.has_job_cards === true,
    quotes: usage?.has_quotes === true,
    board: usage?.has_board_card === true,
    deliveries: usage?.has_cod === true || usage?.has_dispatch_merchant === true || usage?.has_rider_link === true,
  };
}

/**
 * Which optional tools appear in the menu: in use, else the owner's own choice, else the niche default.
 * With no niche chosen, only tools already in use (or turned on) show.
 */
export function visibleTools(usage: Partial<ToolUsage> | undefined): ToolFlags {
  const inUse = toolsInUse(usage);
  const defaults = nicheTools(usage?.business_niche);
  return flags((tool) => inUse[tool] || (usage?.menu_tools?.[tool] ?? defaults.includes(tool)));
}
