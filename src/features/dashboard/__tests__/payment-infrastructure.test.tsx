import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Infrastructure from "../../../../support-suoops/app/admin/payment-infrastructure/page";

const auth = vi.hoisted(() => ({ user: { is_super_admin: true }, authFetch: vi.fn() }));
vi.mock("../../../../support-suoops/app/admin/auth-context", () => ({ useAdminAuth: () => auth }));
const ready = { enabled: true, status: "unused", amount_kobo: 10000, fee_kobo: 1000, balance_kobo: 39000 };

beforeEach(() => {
  auth.authFetch.mockReset();
  auth.user.is_super_admin = true;
});

it("does not load financial information for support staff", () => {
  auth.user.is_super_admin = false;
  render(<Infrastructure />);
  expect(screen.getByRole("alert")).toBeVisible();
  expect(auth.authFetch).not.toHaveBeenCalled();
});

it("requires a code and explicit confirmation, then only verifies the recorded transfer", async () => {
  const pending = { ...ready, reference: "test-reference", status: "pending" };
  auth.authFetch.mockResolvedValueOnce(Response.json(ready))
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(Response.json(pending))
    .mockResolvedValueOnce(Response.json({ ...pending, status: "success" }));
  render(<Infrastructure />);
  fireEvent.click(await screen.findByText("Email confirmation code"));
  const confirm = await screen.findByText("Confirm ₦100 live transfer");
  expect(confirm).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "123456" } });
  expect(auth.authFetch).toHaveBeenCalledTimes(2);
  fireEvent.click(confirm);
  fireEvent.click(await screen.findByText("Check transfer status"));
  expect(await screen.findByText("success")).toBeVisible();
  expect(screen.queryByText("Email confirmation code")).toBeNull();
  expect(auth.authFetch.mock.calls.map(([url]) => url.split("/").pop())).toEqual([
    "payment-infrastructure", "otp", "submit", "check",
  ]);
});

it("keeps submission unavailable when fees are not covered", async () => {
  auth.authFetch.mockResolvedValueOnce(Response.json({ ...ready, balance_kobo: 10999 }));
  render(<Infrastructure />);
  expect(await screen.findByText(/Insufficient balance/)).toBeVisible();
  expect(screen.queryByText("Email confirmation code")).toBeNull();
});
