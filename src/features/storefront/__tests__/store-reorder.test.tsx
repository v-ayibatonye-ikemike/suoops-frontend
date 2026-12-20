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

it("shows opening hours when booking a service", () => {
  vi.stubGlobal("fetch", vi.fn());
  render(<StoreCatalog slug="demo" storeName="Demo" onlinePaymentsEnabled={false}
    products={[{ ...soap, name: "Haircut", fulfilment_type: "service" }]}
    hours={{ "0": { open: "09:00", close: "17:00" }, "5": { open: "10:00", close: "16:00" } }} />);
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  fireEvent.click(screen.getByRole("button", { name: /Review request/ }));
  expect(screen.getByLabelText("Preferred date and time (optional)")).toBeVisible();
  expect(screen.getByText(/Open Mon 09:00–17:00, Sat 10:00–16:00/)).toBeVisible();
  expect(screen.queryByRole("radio", { name: "Delivery" })).toBeNull();
});
