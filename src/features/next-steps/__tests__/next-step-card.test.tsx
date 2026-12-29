import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextStepProvider, useNextStep } from "../next-step-provider";
import { loadState } from "../storage";

const usage = {
  invoices_count: 1, paid_invoices_count: 0, unpaid_invoices_count: 1, overdue_invoices_count: 0,
  has_quick_sale: false, has_whatsapp_invoice: false, expenses_count: 0, has_order_costs: false,
  products_count: 0, products_with_photo_count: 0, has_bookable_services: false, has_store: false,
  storefront_orders_count: 0, has_logged_order: false, has_rider_link: false, has_group_order: false,
  has_ticket_event: false, has_part_payment: false, has_bank_match: false, has_reviews: false,
  has_sent_reminder: false, online_payments_enabled: false, has_logo: false, whatsapp_connected: false,
  bank_details_set: false, tax_profile_set: false, team_members_count: 0,
};

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/invoices" }));
vi.mock("@/features/dashboard/business-workflows", () => ({ useBusinessWorkflow: () => ({ activeStep: null }) }));
vi.mock("@/features/settings/use-team-role", () => ({
  useTeamRole: () => ({ loading: false, error: null, isAdmin: true }),
}));
vi.mock("@/api/client", () => ({
  apiClient: {
    get: vi.fn(async (url: string) => ({ data: url === "/users/me" ? { id: 42 } : usage })),
  },
}));

function FinishAction() {
  const { completed } = useNextStep();
  return <button type="button" onClick={() => completed("invoice_created")}>Save invoice</button>;
}

function renderWithProvider() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextStepProvider><FinishAction /></NextStepProvider>
    </QueryClientProvider>,
  );
}

async function finishAndShow() {
  // Let the user query resolve so the provider knows who is signed in.
  await act(async () => { await Promise.resolve(); });
  fireEvent.click(await screen.findByRole("button", { name: "Save invoice" }));
  return screen.findByRole("status");
}

describe("NextStepProvider card", () => {
  let gtag: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    localStorage.clear();
    gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
  });
  afterEach(() => {
    delete (window as unknown as { gtag?: unknown }).gtag;
  });

  it("shows one suggestion after an action without taking focus, and 'Not now' snoozes it", async () => {
    renderWithProvider();
    const trigger = await screen.findByRole("button", { name: "Save invoice" });
    trigger.focus();
    const card = await finishAndShow();

    expect(card).toHaveAttribute("aria-live", "polite");
    expect(card).toHaveTextContent("Take orders with your own store link");
    expect(document.activeElement).toBe(trigger);
    expect(gtag).toHaveBeenCalledWith("event", "next_step_shown", { suggestion_id: "open-store", trigger: "invoice_created" });

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(loadState(42).snoozedUntil["open-store"]).toBeGreaterThan(Date.now());
    expect(gtag).toHaveBeenCalledWith("event", "next_step_dismissed", {
      suggestion_id: "open-store", trigger: "invoice_created", dismiss_type: "snooze",
    });

    // Cooldown: a second action straight away does not nudge again.
    fireEvent.click(screen.getByRole("button", { name: "Save invoice" }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("'Don't suggest this' hides it for good, and Escape inside the card means 'Not now'", async () => {
    renderWithProvider();
    await finishAndShow();
    fireEvent.click(screen.getByRole("button", { name: "Don't suggest this" }));
    expect(loadState(42).dismissed["open-store"]).toBe(true);

    localStorage.setItem("suoops:next-steps:42", JSON.stringify({ ...loadState(42), lastNudgeAt: 0 }));
    const second = renderAgain();
    const card = await second;
    expect(card).toHaveTextContent("Create invoices on WhatsApp");
    fireEvent.keyDown(screen.getByRole("link", { name: /Connect WhatsApp/ }), { key: "Escape" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(loadState(42).snoozedUntil["whatsapp-invoicing"]).toBeGreaterThan(Date.now());
  });

  it("marks a suggestion done when its button is used", async () => {
    renderWithProvider();
    await finishAndShow();
    const cta = screen.getByRole("link", { name: /Set up my store/ });
    expect(cta).toHaveAttribute("href", "/dashboard/storefront");
    fireEvent.click(cta);
    expect(loadState(42).done["open-store"]).toBe(true);
    expect(gtag).toHaveBeenCalledWith("event", "next_step_clicked", { suggestion_id: "open-store", trigger: "invoice_created" });
  });
});

function renderAgain() {
  document.body.innerHTML = "";
  renderWithProvider();
  return finishAndShow();
}
