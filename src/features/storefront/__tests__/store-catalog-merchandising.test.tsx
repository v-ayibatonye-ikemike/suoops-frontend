import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { StoreCatalog, type StoreProduct } from "../store-catalog";

const products: StoreProduct[] = [
  {
    id: 1,
    name: "Soap",
    description: "A clear soap listing.",
    price: 9000,
    original_price: 10000,
    discount_percent: 10,
    unit: "pcs",
    image_url: "https://example.com/soap.png",
    in_stock: true,
    bundle_label: "Cleaning pair",
  },
  {
    id: 2,
    name: "Sponge",
    description: "A clear sponge listing.",
    price: 2000,
    original_price: 2000,
    discount_percent: 0,
    unit: "pcs",
    image_url: "https://example.com/sponge.png",
    in_stock: true,
    bundle_label: "Cleaning pair",
  },
];

describe("StoreCatalog merchandising", () => {
  it("shows approved discounts and lets a buyer add a shop-together bundle", async () => {
    const user = userEvent.setup();
    render(
      <StoreCatalog
        slug="good-store"
        storeName="Good Store"
        products={products}
        onlinePaymentsEnabled
      />,
    );

    expect(screen.getByText("Shop together")).toBeVisible();
    expect(screen.getByText("Cleaning pair")).toBeVisible();
    expect(screen.getByText("₦10,000")).toHaveClass("line-through");

    await user.click(screen.getByRole("button", { name: "Add all" }));

    expect(screen.getByText("2 items · ₦11,000 subtotal")).toBeVisible();
  });

  it("shows event details and closes ticket sales once the event starts", () => {
    const event = { starts_at: "2030-06-15T18:00:00+00:00", ends_at: null, starts_label: "Sat 15 Jun 2030, 7:00 PM", online: false };
    render(
      <StoreCatalog
        slug="good-store"
        storeName="Good Store"
        products={[
          { ...products[0], id: 3, name: "Jazz Night", bundle_label: null, event: { ...event, venue: "Terra Kulture", sale_state: "on_sale" } },
          { ...products[1], id: 4, name: "Comedy Night", bundle_label: null, in_stock: false, event: { ...event, venue: null, online: true, sale_state: "started" } },
        ]}
        onlinePaymentsEnabled
      />,
    );

    expect(screen.getByText("Terra Kulture")).toBeVisible();
    expect(screen.getByText("Online event")).toBeVisible();
    expect(screen.getByText("Sales closed")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Add" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Notify me" })).toBeNull();
  });
});
