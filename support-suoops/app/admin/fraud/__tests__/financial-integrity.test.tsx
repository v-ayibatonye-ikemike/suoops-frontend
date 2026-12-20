import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { FinancialIntegrity } from "../financial-integrity";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../auth-context", () => ({ useAdminAuth: () => auth.value }));

const drift = {
  id: 4, check: "wallet_drift", label: "Wallet balance differs from its ledger", subject: "user:7",
  user_id: 7, business_name: "Ada Foods", amount_kobo: -300000, details: {},
  first_seen_at: "2026-12-20T05:30:00Z", last_seen_at: "2026-12-20T05:30:00Z", resolved_at: null, resolution_note: null,
};

function mount(superAdmin: boolean) {
  const authFetch = vi.fn(async (url: string) => Response.json(
    url.includes("/alerts?") ? { total: 1, open_by_check: { wallet_drift: 1 }, items: [drift] } : { resolved: true },
  ));
  auth.value = { token: "t", authFetch, user: { is_super_admin: superAdmin } };
  render(<FinancialIntegrity />);
  return authFetch;
}

afterEach(() => vi.restoreAllMocks());

it("requires a note and confirmation before a super-admin accepts wallet drift", async () => {
  const authFetch = mount(true);
  expect(await screen.findByText("Wallet balance differs from its ledger")).toBeVisible();
  expect(screen.getByText("−₦3,000.00")).toBeVisible();
  const resolve = screen.getByRole("button", { name: "Accept balance & resolve" });
  expect(resolve).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Resolution note"), { target: { value: "Matched Paystack settlement report" } });
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(resolve);
  expect(authFetch).toHaveBeenCalledTimes(1);
  fireEvent.click(resolve);
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith(
    "https://api.suoops.com/admin/integrity/alerts/4/resolve",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ note: "Matched Paystack settlement report" }) }),
  ));
});

it("shows alerts to support admins without resolution controls", async () => {
  mount(false);
  expect(await screen.findByText(/Ada Foods \(user 7\)/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /resolve|Run checks/i })).toBeNull();
  expect(screen.getByText(/A super-admin must investigate/)).toBeVisible();
});
