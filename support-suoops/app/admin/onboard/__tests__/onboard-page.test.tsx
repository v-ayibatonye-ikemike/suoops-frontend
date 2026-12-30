import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SMEOnboardPage from "../page";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../auth-context", () => ({ useAdminAuth: () => auth.value }));

const API = "https://api.suoops.com/admin/sme-onboard";
const NICHES_URL = "https://api.suoops.com/admin/niches";
const message = "🎂 *Welcome to SuoOps, Chidi!*\n\n_invoice Chidi 08012345678, 5000 jollof_";
const niches = [
  { key: "beauty", label: "Salons & beauty", mode: "bookings" },
  { key: "food", label: "Cakes & food", mode: "orders" },
  { key: "hotel", label: "Hotels & guest houses", mode: "stays" },
];
const recent = {
  total: 4,
  activated: 1,
  activation_rate: 25,
  items: [
    {
      id: 7, name: "Ada", business_name: "Ada's Salon", phone: "+2348030000001", created_at: null, last_login: null,
      invoices: 0, first_invoice_at: null, business_niche: "beauty", business_niche_label: "Salons & beauty",
    },
  ],
};
const preview = {
  phone: "+2348031112222",
  existing_account: null,
  business_niche: "food",
  business_niche_label: "Cakes & food",
  wallet_topup_naira: 400,
  wallet_after_naira: 500,
  invites: [{ email: "staff@example.com", status: "invite", detail: null }],
  whatsapp_message: message,
  warnings: [],
};
const result = {
  user_id: 42, phone: "+2348031112222", is_new_user: true, wallet_credited: true, wallet_balance_naira: 500,
  team_created: true, invites: [{ email: "staff@example.com", status: "invited", detail: null }], invites_sent: 1,
  whatsapp_sent: false, whatsapp_message: message, message: "account created",
  business_niche: "food", business_niche_label: "Cakes & food", niche_updated: true, referral_recorded: false,
  warnings: ["Referral code “NOPE” was not found, so it was ignored."],
};

afterEach(() => vi.restoreAllMocks());

it("validates, previews without side effects, then onboards and offers a manual WhatsApp fallback", async () => {
  const authFetch = vi.fn(async (url: string) => {
    if (url === NICHES_URL) return Response.json(niches);
    if (url.startsWith(`${API}/recent`)) return Response.json(recent);
    if (url === `${API}/preview`) return Response.json(preview);
    if (url === API) return Response.json(result, { status: 201 });
    throw new Error(`unexpected ${url}`);
  });
  auth.value = { authFetch };
  render(<SMEOnboardPage />);

  expect(await screen.findByText("25%")).toBeVisible();
  expect(screen.getByText("Salons & beauty", { selector: "span" })).toBeVisible();
  const nicheSelect = screen.getByLabelText("Business niche");
  expect(await screen.findByRole("option", { name: "Cakes & food" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Stays — rooms and shortlets" })).toContainElement(
    screen.getByRole("option", { name: "Hotels & guest houses" }),
  );

  fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "0123" } });
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(screen.getByText("Enter a valid number, e.g. 08012345678")).toBeVisible();
  expect(authFetch).not.toHaveBeenCalledWith(`${API}/preview`, expect.anything());

  fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "0803 111 2222" } });
  expect(screen.getByText("Will use +2348031112222")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Owner's name"), { target: { value: "Chidi Okafor" } });
  fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Chidi's Bar" } });
  fireEvent.change(nicheSelect, { target: { value: "food" } });
  fireEvent.change(screen.getByLabelText(/Referral code/), { target: { value: " NOPE " } });
  fireEvent.change(screen.getByLabelText("Staff email 1"), { target: { value: "staff@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Review" }));

  await waitFor(() =>
    expect(authFetch).toHaveBeenCalledWith(`${API}/preview`, expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        phone: "0803 111 2222", name: "Chidi Okafor", business_name: "Chidi's Bar",
        business_niche: "food", staff_emails: ["staff@example.com"], notes: null, referral_code: "NOPE",
      }),
    })),
  );
  expect(await screen.findByText("Add ₦400 so the wallet starts at ₦500")).toBeVisible();
  expect(screen.getByText("Welcome to SuoOps, Chidi!").tagName).toBe("STRONG");
  expect(screen.getByText("Niche: Cakes & food")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Confirm & onboard" }));
  expect(await screen.findByText("Chidi's Bar is on SuoOps")).toBeVisible();
  expect(screen.getByText("WhatsApp guide wasn't delivered")).toBeVisible();
  expect(screen.getByText("Niche set to Cakes & food — their store is set up for it")).toBeVisible();
  expect(screen.getByText(/NOPE” was not found/)).toBeVisible();
  expect(screen.getByRole("link", { name: /Open in WhatsApp/ })).toHaveAttribute(
    "href",
    `https://wa.me/2348031112222?text=${encodeURIComponent(message)}`,
  );
  expect(screen.getByRole("link", { name: "Set up their store page" })).toHaveAttribute("href", "/admin/concierge?id=42");
});
