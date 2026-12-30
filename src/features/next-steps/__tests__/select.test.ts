import { describe, expect, it } from "vitest";

import type { FeatureUsage } from "../registry";
import {
  COOLDOWN_MS,
  SNOOZE_MS,
  dismissForever,
  emptyState,
  markDone,
  pickForHome,
  pickForTrigger,
  recordNudge,
  snooze,
  type SelectionInput,
} from "../select";

const NOW = Date.UTC(2026, 4, 12, 10, 0, 0);

const freshUsage = (over: Partial<FeatureUsage> = {}): FeatureUsage => ({
  invoices_count: 1,
  paid_invoices_count: 0,
  unpaid_invoices_count: 1,
  overdue_invoices_count: 0,
  has_quick_sale: false,
  has_whatsapp_invoice: false,
  expenses_count: 0,
  has_order_costs: false,
  products_count: 0,
  products_with_photo_count: 0,
  has_bookable_services: false,
  has_store: false,
  storefront_orders_count: 0,
  has_logged_order: false,
  has_rider_link: false,
  has_group_order: false,
  has_ticket_event: false,
  has_part_payment: false,
  has_bank_match: false,
  has_reviews: false,
  has_sent_reminder: false,
  online_payments_enabled: false,
  has_logo: false,
  whatsapp_connected: false,
  bank_details_set: false,
  tax_profile_set: false,
  team_members_count: 0,
  ...over,
});

const input = (over: Partial<SelectionInput> = {}): SelectionInput => ({
  usage: freshUsage(),
  isOwner: true,
  state: emptyState(),
  now: NOW,
  ...over,
});

describe("pickForTrigger", () => {
  it("offers the first hand-off the business has not used yet", () => {
    expect(pickForTrigger("invoice_created", input())?.id).toBe("open-store");
    const usage = freshUsage({ has_store: true });
    expect(pickForTrigger("invoice_created", input({ usage }))?.id).toBe("whatsapp-invoicing");
  });

  it("skips owner-only suggestions for team members", () => {
    expect(pickForTrigger("invoice_created", input({ isOwner: false }))?.id).toBe("whatsapp-invoicing");
    expect(pickForTrigger("logo_uploaded", input({ isOwner: false }))).toBeNull();
  });

  it("skips suggestions that were clicked, dismissed or shown elsewhere on screen", () => {
    let state = markDone(emptyState(), "open-store");
    state = dismissForever(state, "whatsapp-invoicing");
    expect(pickForTrigger("invoice_created", input({ state }))?.id).toBe("add-logo");
    expect(pickForTrigger("invoice_created", input({ state, exclude: new Set(["add-logo"]) }))?.id).toBe("track-stock");
  });

  it("brings snoozed suggestions back after seven days", () => {
    const state = snooze(emptyState(), "open-store", NOW);
    expect(pickForTrigger("invoice_created", input({ state, now: NOW + COOLDOWN_MS }))?.id).toBe("whatsapp-invoicing");
    expect(pickForTrigger("invoice_created", input({ state, now: NOW + SNOOZE_MS + 1 }))?.id).toBe("open-store");
  });

  it("waits ten minutes between nudges and stops after three a day", () => {
    let state = recordNudge(emptyState(), NOW);
    expect(pickForTrigger("invoice_created", input({ state, now: NOW + COOLDOWN_MS - 1 }))).toBeNull();
    expect(pickForTrigger("invoice_created", input({ state, now: NOW + COOLDOWN_MS }))).not.toBeNull();

    state = recordNudge(recordNudge(state, NOW + COOLDOWN_MS), NOW + 2 * COOLDOWN_MS);
    expect(pickForTrigger("invoice_created", input({ state, now: NOW + 4 * COOLDOWN_MS }))).toBeNull();
    const nextDay = NOW + 24 * 60 * 60 * 1000;
    expect(pickForTrigger("invoice_created", input({ state, now: nextDay }))).not.toBeNull();
  });

  it("applies per-trigger conditions and context", () => {
    const busy = freshUsage({ has_store: true, has_whatsapp_invoice: true, has_logo: true, products_count: 2 });
    expect(pickForTrigger("invoice_created", input({ usage: busy }))).toBeNull();
    const established = { ...busy, invoices_count: 5 };
    expect(pickForTrigger("invoice_created", input({ usage: established }))?.id).toBe("invite-team");

    const withStore = freshUsage({ has_store: true });
    expect(pickForTrigger("product_added", input({ usage: withStore, ctx: { fulfilmentType: "service" } }))).toBeNull();
    expect(pickForTrigger("product_added", input({ usage: withStore, ctx: { fulfilmentType: "physical" } }))?.id)
      .toBe("group-orders");

    expect(pickForTrigger("group_order_created", input())).toBeNull();
    expect(pickForTrigger("group_order_created", input({ ctx: { groupOrderId: 7 } }))?.id).toBe("share-group-link");
  });
});

describe("tools outside the business's menu", () => {
  it("only suggests a tool that is in the menu", () => {
    const usage = (over: Partial<FeatureUsage>) => freshUsage({ storefront_orders_count: 1, has_store: true, ...over });
    const state = markDone(emptyState(), "update-order-progress");
    const pick = (over: Partial<FeatureUsage>) => pickForTrigger("storefront_order_accepted", input({ usage: usage(over), state }))?.id;
    expect(pick({ business_niche: "food" })).toBe("production-board");
    expect(pick({ business_niche: "retail" })).toBe("rider-link");
    expect(pick({ business_niche: "retail", menu_tools: { board: true } })).toBe("production-board");
    expect(pickForTrigger("job_card_created", input({ usage: freshUsage({ business_niche: "laundry" }) }))?.id).not.toBe("send-quote");
  });
});

describe("pickForHome", () => {
  it("shows at most three unused, undismissed suggestions and nothing once all are handled", () => {
    expect(pickForHome(input()).map((s) => s.id)).toEqual(["whatsapp-invoicing", "record-expenses", "open-store"]);

    const usage = freshUsage({ has_whatsapp_invoice: true, expenses_count: 3 });
    const state = dismissForever(emptyState(), "open-store");
    expect(pickForHome(input({ usage, state, isOwner: false })).map((s) => s.id))
      .toEqual(["track-stock", "bookable-service", "expense-on-whatsapp"]);

    let all = emptyState();
    for (const s of pickForHome(input(), 100)) all = dismissForever(all, s.id);
    expect(pickForHome(input({ state: all }))).toEqual([]);
  });
});
