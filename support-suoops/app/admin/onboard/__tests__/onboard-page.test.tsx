import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SMEOnboardPage from "../page";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../auth-context", () => ({ useAdminAuth: () => auth.value }));

const API = "https://api.suoops.com/admin/sme-onboard";
const message = "🍻 *Welcome to SuoOps, Chidi!*\n\n_invoice Chidi 08012345678, 5000 drinks_";
const recent = { total: 4, activated: 1, activation_rate: 25, items: [] };
const preview = {
  phone: "+2348031112222",
  existing_account: null,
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
};

afterEach(() => vi.restoreAllMocks());

it("validates, previews without side effects, then onboards and offers a manual WhatsApp fallback", async () => {
  const authFetch = vi.fn(async (url: string) => {
    if (url.startsWith(`${API}/recent`)) return Response.json(recent);
    if (url === `${API}/preview`) return Response.json(preview);
    if (url === API) return Response.json(result, { status: 201 });
    throw new Error(`unexpected ${url}`);
  });
  auth.value = { authFetch };
  render(<SMEOnboardPage />);

  expect(await screen.findByText("25%")).toBeVisible();

  fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "0123" } });
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(screen.getByText("Enter a valid number, e.g. 08012345678")).toBeVisible();
  expect(authFetch).not.toHaveBeenCalledWith(`${API}/preview`, expect.anything());

  fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "0803 111 2222" } });
  expect(screen.getByText("Will use +2348031112222")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Owner's name"), { target: { value: "Chidi Okafor" } });
  fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Chidi's Bar" } });
  fireEvent.click(screen.getByRole("button", { name: /Bar \/ Restaurant/ }));
  fireEvent.change(screen.getByLabelText("Staff email 1"), { target: { value: "staff@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Review" }));

  await waitFor(() =>
    expect(authFetch).toHaveBeenCalledWith(`${API}/preview`, expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        phone: "0803 111 2222", name: "Chidi Okafor", business_name: "Chidi's Bar",
        business_type: "bar_restaurant", staff_emails: ["staff@example.com"], notes: null,
      }),
    })),
  );
  expect(await screen.findByText("Add ₦400 so the wallet starts at ₦500")).toBeVisible();
  expect(screen.getByText("Welcome to SuoOps, Chidi!").tagName).toBe("STRONG");

  fireEvent.click(screen.getByRole("button", { name: "Confirm & onboard" }));
  expect(await screen.findByText("Chidi's Bar is on SuoOps")).toBeVisible();
  expect(screen.getByText("WhatsApp guide wasn't delivered")).toBeVisible();
  expect(screen.getByRole("link", { name: /Open in WhatsApp/ })).toHaveAttribute(
    "href",
    `https://wa.me/2348031112222?text=${encodeURIComponent(message)}`,
  );
  expect(screen.getByRole("link", { name: "Set up their store page" })).toHaveAttribute("href", "/admin/concierge?id=42");
});
