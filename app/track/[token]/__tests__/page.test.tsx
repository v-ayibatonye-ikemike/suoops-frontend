import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import TrackOrderPage from "../page";

const order = {
  store: { name: "Ada Cakes", slug: "ada-cakes", logo_url: null, whatsapp_url: "https://wa.me/2348000000000" },
  stage: "invoice_sent", stage_label: "Invoice sent",
  steps: [
    { key: "received", label: "Request received", done: true },
    { key: "invoice_sent", label: "Invoice sent", done: true },
    { key: "paid", label: "Payment received", done: false },
  ],
  fulfilment_method: "pickup", needed_by: "2030-06-15T13:30:00+00:00", created_at: "2030-06-10T10:00:00+00:00",
  updated_at: null, amount: "18000.00", lines: [{ description: "Birthday cake", quantity: 2 }],
  pay_url: "https://suoops.com/pay/INV-1", payment_confirmation: null,
};

afterEach(() => vi.unstubAllGlobals());

async function show(response: Response) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  render(await TrackOrderPage({ params: Promise.resolve({ token: "abc123abc123abc123abc123" }) }));
}

it("shows the merchant's order progress, items and payment link", async () => {
  await show(Response.json(order));
  expect(screen.getByRole("heading", { level: 1, name: "Invoice sent" })).toBeVisible();
  expect(screen.getByText("Ada Cakes")).toBeVisible();
  expect(screen.getByText(/Needed by .*15 Jun/)).toBeVisible();
  expect(screen.getByText("Pickup")).toBeVisible();
  expect(screen.getByRole("link", { name: "View and pay invoice" })).toHaveAttribute("href", order.pay_url);
  expect(screen.getByRole("list", { name: "Order progress" })).toHaveTextContent(/Payment received \(not yet\)/);
  expect(screen.getByText("Birthday cake")).toBeVisible();
  expect(screen.queryByText(/SuoOps/)).toBeNull();
  expect(screen.queryByRole("link", { name: "Order again" })).toBeNull();
  const updates = new URL(screen.getByRole("link", { name: "Get updates on WhatsApp" }).getAttribute("href")!);
  expect(updates.searchParams.get("text")).toContain("TRK-abc123abc123abc123abc123");
});

it("explains a declined request without progress steps", async () => {
  await show(Response.json({ ...order, stage: "declined", stage_label: "Declined by the seller", steps: [], pay_url: null }));
  expect(screen.getByText(/could not take this order request/)).toBeVisible();
  expect(screen.queryByRole("list", { name: "Order progress" })).toBeNull();
  expect(screen.queryByText(/Needed by/)).toBeNull();
  expect(screen.queryByRole("link", { name: "Get updates on WhatsApp" })).toBeNull();
});

it("tells the buyer when the link is wrong", async () => {
  await show(new Response(null, { status: 404 }));
  expect(screen.getByRole("heading", { name: "Order not found" })).toBeVisible();
});

it("offers Order again once an order is completed", async () => {
  await show(Response.json({ ...order, stage: "completed", stage_label: "Completed", pay_url: null }));
  expect(screen.getByRole("link", { name: "Order again" }))
    .toHaveAttribute("href", "/store/ada-cakes?reorder=abc123abc123abc123abc123");
});
