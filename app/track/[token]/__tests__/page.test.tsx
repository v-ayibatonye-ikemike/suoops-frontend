import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  // The merchant owns the page; SuoOps only appears in the subtle growth link.
  expect(screen.getAllByText(/SuoOps/)).toHaveLength(1);
  expect(screen.getByRole("link", { name: /free on SuoOps/ })).toHaveAttribute(
    "href", "/register?utm_source=track&utm_medium=powered_by",
  );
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

it("shows a merchant delivery's receiver only what to pay on delivery", async () => {
  const job = { ...order, merchant_job: true, fulfilment_method: "delivery", pay_url: null };
  await show(Response.json({ ...job, amount: "15000.00", cod_amount: "15000.00", already_paid: false }));
  expect(screen.getByText("To pay on delivery").parentElement).toHaveTextContent("₦15,000");
  expect(screen.queryByText("Total")).toBeNull();
});

it("tells a merchant delivery's receiver when nothing is due", async () => {
  await show(Response.json({ ...order, merchant_job: true, amount: "0.00", cod_amount: null, already_paid: true, pay_url: null }));
  expect(screen.getByText(/Already paid — nothing to pay on delivery/)).toBeVisible();
  expect(screen.queryByText("Total")).toBeNull();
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

it("shows the rider's latest position on a free map while the order is out for delivery", async () => {
  const updated = new Date(Date.now() - 3 * 60_000).toISOString();
  await show(Response.json({
    ...order, stage: "out_for_delivery", stage_label: "Out for delivery", fulfilment_method: "delivery", pay_url: null,
    delivery: {
      pickup_area: "Ikeja, Lagos", dropoff_area: "Lekki, Lagos", is_job: true, rider_name: "Musa",
      rider_phone: "+2348051112222", location: { lat: 6.4281, lng: 3.4219, updated_at: updated },
    },
  }));
  expect(screen.getByText("From Ikeja, Lagos → to Lekki, Lagos")).toBeVisible();
  expect(screen.getByText("Musa is on the way.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Call rider" })).toHaveAttribute("href", "tel:+2348051112222");
  expect(screen.getByTitle("Rider's last location").getAttribute("src")).toContain("openstreetmap.org/export/embed.html");
  expect(screen.getByTitle("Rider's last location").getAttribute("src")).toContain("marker=6.4281,3.4219");
  expect(screen.getByRole("link", { name: "Open in Google Maps" }))
    .toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=6.4281,3.4219");
  expect(screen.getByText("Updated 3 min ago")).toBeVisible();
  expect(screen.getByText(/WhatsApp live location/)).toBeVisible();
});

const booking = {
  status: "no_reply", starts_at: "2030-06-15T09:00:00+00:00", duration_minutes: 60, confirmed_at: null,
  can_confirm: true, can_reschedule: true, reschedule_blocked_reason: null, reschedule_deadline: "2030-06-14T09:00:00+00:00",
  reschedules_left: 1, can_cancel: true,
  policy: {
    reminders: true, reschedule_cutoff_hours: 24, max_reschedules: 1, deposit_kept_on_cancel: true,
    cancellation_policy: "Cancel 24 hours ahead or lose the deposit.",
    summary: "You can change your time yourself once, up to 24 hours before your booking.",
  },
};

it("lets the customer confirm a booking from the tracking link", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...order, appointment: booking }))
    .mockResolvedValueOnce(Response.json({ needed_by: booking.starts_at, appointment: { ...booking, status: "confirmed", can_confirm: false } }));
  vi.stubGlobal("fetch", fetchMock);
  render(await TrackOrderPage({ params: Promise.resolve({ token: "abc123abc123abc123abc123" }) }));
  expect(screen.queryByText(/Needed by/)).toBeNull();
  expect(screen.getByRole("heading", { name: "Your booking" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Confirm I'm coming" }));
  expect(await screen.findByText(/Ada Cakes knows you're coming/)).toBeVisible();
  expect(fetchMock.mock.calls[1][0]).toMatch(/\/public\/orders\/abc123abc123abc123abc123\/appointment\/confirm$/);
  expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "POST" });
  expect(screen.queryByRole("button", { name: "Confirm I'm coming" })).toBeNull();
});

it("shows the cancellation policy and deposit terms before cancelling", async () => {
  await show(Response.json({ ...order, appointment: booking }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
  expect(screen.getAllByText("Cancel 24 hours ahead or lose the deposit.")[0]).toBeVisible();
  expect(screen.getByText("If you paid a deposit, the business keeps it.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Yes, cancel" })).toBeVisible();
});

it("offers to stop rebooking reminders from the nudge link", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...order, appointment: null, rebook_opt_out: false })));
  render(await TrackOrderPage({
    params: Promise.resolve({ token: "abc123abc123abc123abc123" }), searchParams: Promise.resolve({ stop: "rebook" }),
  }));
  expect(screen.getByRole("button", { name: "Stop rebooking reminders" })).toBeVisible();
});
