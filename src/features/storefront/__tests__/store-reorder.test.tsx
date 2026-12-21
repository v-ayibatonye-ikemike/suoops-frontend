import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { StoreCatalog, type StoreProduct } from "../store-catalog";

vi.mock("../buyer-shopping-assistant", () => ({ BuyerShoppingAssistant: () => null }));
vi.mock("../current-location-capture", () => ({ CurrentLocationCapture: () => null }));

const soap: StoreProduct = {
  id: 1, name: "Soap", description: null, price: 1000, unit: "pcs", image_url: null, in_stock: true,
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

it("refills the cart from a completed order's Order again link", async () => {
  window.history.replaceState({}, "", "/store/demo?reorder=tok123");
  const fetchMock = vi.fn().mockResolvedValue(Response.json({
    store: { slug: "demo" }, lines: [{ product_id: 1, quantity: 3 }, { product_id: 99, quantity: 1 }, { quantity: 1 }],
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(<StoreCatalog slug="demo" storeName="Demo" products={[soap]} onlinePaymentsEnabled={false} />);
  const dialog = within(await screen.findByRole("dialog", { name: "Invoice request" }));
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/public\/orders\/tok123$/);
  expect(dialog.getByText(/We added your last order/)).toBeVisible();
  expect(dialog.getByLabelText("Soap quantity")).toHaveTextContent("3");
});

it("ignores reorder links from another store", async () => {
  window.history.replaceState({}, "", "/store/demo?reorder=tok123");
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ store: { slug: "other" }, lines: [{ product_id: 1, quantity: 3 }] }));
  vi.stubGlobal("fetch", fetchMock);
  render(<StoreCatalog slug="demo" storeName="Demo" products={[soap]} onlinePaymentsEnabled={false} />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(screen.queryByRole("dialog", { name: "Invoice request" })).toBeNull();
});

it("books a service from free time slots and reloads them if the slot was just taken", async () => {
  const everyDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [String(d), { open: "09:00", close: "17:00" }]));
  const requests: Record<string, unknown>[] = [];
  let free = ["09:00", "10:00", "10:30"];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("/slots?")) return Response.json({ slots: free });
    requests.push(JSON.parse(String(init?.body)));
    if (requests.length === 1) {
      free = ["09:00", "10:30"];
      return Response.json({ detail: "That time is no longer available. Choose another time." }, { status: 409 });
    }
    return Response.json({ received: true, tracking_url: "https://suoops.com/track/x" });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<StoreCatalog slug="demo" storeName="Demo Barbers" onlinePaymentsEnabled={false} hours={everyDay}
    products={[{ ...soap, name: "Haircut", price: 5000, fulfilment_type: "service", duration_minutes: 30 }]} />);

  fireEvent.click(screen.getByRole("button", { name: "Book" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Invoice request" }));
  expect(dialog.getByText(/Choose a day and time \(30 min, Lagos time\)/)).toBeVisible();
  expect(dialog.queryByLabelText(/Preferred date and time/)).toBeNull();
  const days = dialog.getAllByRole("radio", { name: /\w{3}, \d+ \w{3}|\w{3} \d+ \w{3}/ });
  fireEvent.click(days[1]);
  await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => /\/public\/store\/demo\/slots\?date=\d{4}-\d{2}-\d{2}&minutes=30$/.test(String(u)))).toBe(true));
  fireEvent.change(dialog.getByLabelText(/Your name/i), { target: { value: "Ada" } });
  fireEvent.change(dialog.getByLabelText(/Email/i), { target: { value: "ada@example.com" } });
  expect(dialog.getByText("Choose a date and time for your booking.")).toBeVisible();
  fireEvent.click(await dialog.findByRole("radio", { name: "10:00" }));
  fireEvent.click(dialog.getByRole("button", { name: /Send invoice request/ }));

  expect(await dialog.findByText("That time is no longer available. Choose another time.")).toBeVisible();
  expect(requests[0].needed_by).toMatch(/^\d{4}-\d{2}-\d{2}T10:00:00\+01:00$/);
  await waitFor(() => expect(dialog.queryByRole("radio", { name: "10:00" })).toBeNull());
  fireEvent.click(dialog.getByRole("radio", { name: "10:30" }));
  fireEvent.click(dialog.getByRole("button", { name: /Send invoice request/ }));
  await waitFor(() => expect(requests[1]?.needed_by).toMatch(/T10:30:00\+01:00$/));
});
