import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ConciergeSetup } from "../concierge-setup";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../auth-context", () => ({ useAdminAuth: () => auth.value }));

const base = {
  business: { id: 7, name: "Adimora Okafor", business_name: "Nuts About Cakes", has_phone: true, has_email: true, logo_url: null },
  storefront: { enabled: false, link_active: false, slug: null, link: null, description: null, address: null, city: null,
    state: null, hours: null, announcement: null, suggestions: [] },
  products: [], consent: null, log: [],
};
const unlocked = { ...base, consent: { admin_email: "me@suoops.com", note: "Agreed on a call today", expires_at: "2026-12-23T09:00:00Z" },
  log: [{ action: "consent", admin_email: "me@suoops.com", detail: { note: "Agreed on a call today" }, created_at: "2026-12-21T09:00:00Z" }] };

afterEach(() => vi.restoreAllMocks());

it("keeps setup locked until the owner's agreement is recorded, then adds a pasted price list", async () => {
  const authFetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/consent")) return Response.json(unlocked);
    if (url.endsWith("/products/bulk")) return Response.json({ ...unlocked, created: 2, skipped: ["hello"],
      products: [{ id: 1, name: "Chocolate cake", price: "25000", fulfilment_type: "physical", image_url: null }] });
    expect(init).toBeUndefined();
    return Response.json(base);
  });
  auth.value = { token: "t", authFetch };
  render(<ConciergeSetup businessId={7} />);

  expect(await screen.findByRole("heading", { name: "Set up Nuts About Cakes" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Save and turn on page" })).toBeDisabled();
  const record = screen.getByRole("button", { name: "Record agreement" });
  expect(record).toBeDisabled();
  fireEvent.click(screen.getByLabelText("The owner agreed to SuoOps setting up their page"));
  fireEvent.change(screen.getByLabelText("How and when they agreed"), { target: { value: "Agreed on a call today" } });
  fireEvent.click(record);
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith("https://api.suoops.com/admin/concierge/7/consent",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ agreed: true, note: "Agreed on a call today" }) })));

  expect(await screen.findByText(/Setup is open until/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Save and turn on page" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Send link to owner" })).toBeDisabled();

  fireEvent.change(screen.getByLabelText("Price list"), { target: { value: "Chocolate cake – 25000\nhello" } });
  fireEvent.change(screen.getByLabelText("Type for every line"), { target: { value: "service" } });
  fireEvent.click(screen.getByRole("button", { name: "Add all" }));
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith("https://api.suoops.com/admin/concierge/7/products/bulk",
    expect.objectContaining({ body: JSON.stringify({ text: "Chocolate cake – 25000\nhello", fulfilment_type: "service" }) })));
  expect(await screen.findByRole("status")).toHaveTextContent("2 added. Skipped lines without a price: hello");
  expect(screen.getByText(/Chocolate cake · ₦25,000/)).toBeVisible();
});
