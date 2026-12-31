import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import {
  ActivationJourney,
  type ActivationState,
  getFirstPaymentSteps,
  getNextActivationAction,
  storeLinkNoun,
} from "../activation-journey";
import { getNiche } from "@/features/business-niche/niches";

const openInvoiceDrawer = vi.fn();

vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({
    open: openInvoiceDrawer,
    close: vi.fn(),
  }),
}));

vi.mock("@/api/client", () => ({
  apiClient: { get: vi.fn() },
}));

const completeState: ActivationState = {
  business_profile_ready: true,
  bank_details_ready: true,
  storefront_enabled: true,
  storefront_profile_ready: true,
  product_count: 1,
  online_payments_enabled: true,
  invoice_count: 1,
  paid_invoice_count: 1,
  progress_percent: 100,
};

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

describe("getNextActivationAction", () => {
  it("prioritises core activation in a clear order", () => {
    expect(
      getNextActivationAction({
        ...completeState,
        business_profile_ready: false,
        bank_details_ready: false,
        invoice_count: 0,
      })?.id,
    ).toBe("business");
    expect(
      getNextActivationAction({
        ...completeState,
        bank_details_ready: false,
        invoice_count: 0,
      })?.id,
    ).toBe("bank");
    expect(
      getNextActivationAction({ ...completeState, invoice_count: 0 })?.id,
    ).toBe("invoice");
    expect(
      getNextActivationAction({
        ...completeState,
        online_payments_enabled: false,
        paid_invoice_count: 0,
      })?.id,
    ).toBe("payment");
    expect(
      getNextActivationAction({ ...completeState, paid_invoice_count: 0 })?.id,
    ).toBe("payment");
  });

  it("finishes setup without promoting a shop or online payments", () => {
    const state = {
      ...completeState,
      storefront_enabled: false,
      storefront_profile_ready: false,
      product_count: 0,
      paid_invoice_count: 0,
    };

    expect(getNextActivationAction(state)?.id).toBe("payment");
    expect(getNextActivationAction({ ...state, paid_invoice_count: 1, online_payments_enabled: false })).toBeNull();
    expect(getNextActivationAction(completeState)).toBeNull();
  });

  it("lets sellers prepare products or services before bank setup but keeps bank details before invoicing", () => {
    expect(getNextActivationAction({
      ...completeState, product_count: 0, bank_details_ready: false, invoice_count: 0,
    }, true)?.id).toBe("catalogue");
    expect(getNextActivationAction({
      ...completeState, product_count: 1, bank_details_ready: false, invoice_count: 0,
    }, true)?.id).toBe("bank");
    expect(getNextActivationAction({
      ...completeState, product_count: 1, bank_details_ready: true, invoice_count: 0,
    }, true)?.id).toBe("invoice");
  });
});

describe("getFirstPaymentSteps", () => {
  const fresh = { ...completeState, bank_details_ready: false, invoice_count: 0, paid_invoice_count: 0 };

  it("walks a new business through niche, share and paid with niche-aware copy", () => {
    const steps = getFirstPaymentSteps({
      state: fresh, nicheKey: "beauty", nicheConfirmed: false, storeLink: null, linkShared: false,
    });
    expect(steps.map((s) => [s.id, s.done])).toEqual([["niche", false], ["share", false], ["paid", false]]);
    expect(steps[0].href).toBe("/dashboard/settings#business-type");
    expect(steps[1]).toMatchObject({ title: "Get your order link", href: "/dashboard/storefront" });
    expect(steps[2]).toMatchObject({ cta: "Add your bank account", href: "/dashboard/settings#bank-details" });

    const booked = getFirstPaymentSteps({
      state: { ...fresh, bank_details_ready: true }, nicheKey: "beauty", nicheConfirmed: true,
      storeLink: "https://suoops.com/s/ada", linkShared: false,
    });
    expect(booked[0]).toMatchObject({ done: true, title: "Business type: " + getNiche("beauty")!.label });
    expect(booked[1].title).toBe(`Share your ${storeLinkNoun("beauty")}`);
    expect(booked[1].shareUrl).toContain(encodeURIComponent("https://suoops.com/s/ada"));
    expect(booked[2].opensInvoiceDrawer).toBe(true);
  });

  it("counts an invoice as sharing and points to who owes you", () => {
    const steps = getFirstPaymentSteps({
      state: { ...completeState, invoice_count: 2, paid_invoice_count: 0 },
      nicheKey: null, nicheConfirmed: true, storeLink: null, linkShared: false,
    });
    expect(steps[1].done).toBe(true);
    expect(steps[2]).toMatchObject({ done: false, href: "/dashboard/invoices" });
  });
});

function mockApi(state: ActivationState | Error) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
    if (url === "/users/me/activation-state") {
      if (state instanceof Error) throw state;
      return { data: state };
    }
    if (url === "/users/me/niche") return { data: { business_niche: "fashion", business_niche_confirmed: true } };
    if (url === "/inventory/storefront") return { data: { enabled: false, link: null } };
    throw new Error(`unexpected ${url}`);
  });
}

describe("ActivationJourney", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("shows 3 focused steps with progress and keeps the rest under Explore more", async () => {
    mockApi({ ...completeState, invoice_count: 0, paid_invoice_count: 0 });
    const user = userEvent.setup();
    renderWithClient(<ActivationJourney />);

    expect(await screen.findByRole("heading", { name: "Get your first payment" })).toBeVisible();
    expect(await screen.findByText("1 of 3")).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.queryByRole("list", { name: "Business workflows" })).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: /set up your store link/i })).toHaveAttribute("href", "/dashboard/storefront");
    await user.click(screen.getByRole("button", { name: /or create an invoice/i }));
    expect(openInvoiceDrawer).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: /explore more/i }));
    expect(screen.getByRole("list", { name: "Business workflows" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Set up tax and review a report" })).toBeVisible();
  });

  it("hides once the first payment is in", async () => {
    mockApi(completeState);
    const { container } = renderWithClient(<ActivationJourney />);
    await waitFor(() => expect(vi.mocked(apiClient.get)).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });

  it("shows setup failures explicitly and recovers without blocking the workspace", async () => {
    mockApi(new Error("offline"));
    renderWithClient(<ActivationJourney />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Your workspace is still available");
    mockApi({ ...completeState, product_count: 0, invoice_count: 0, paid_invoice_count: 0 });
    await userEvent.click(screen.getByRole("button", { name: "Retry setup" }));
    expect(await screen.findByRole("heading", { name: "Get your first payment" })).toBeVisible();
  });
});
