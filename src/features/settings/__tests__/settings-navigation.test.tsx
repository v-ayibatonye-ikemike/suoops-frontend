import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SettingsPage from "../../../../app/(dashboard)/dashboard/settings/page";
import WalletPage from "../../../../app/(dashboard)/dashboard/billing/purchase/page";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { logout, bank, store } = vi.hoisted(() => ({ logout: vi.fn(), bank: vi.fn(), store: vi.fn() }));
vi.mock("@/features/auth/use-auth-session", () => ({ useLogout: () => logout }));
vi.mock("@/api/client", () => ({ apiClient: { get: async () => ({ data: {
  name: "Ada", phone_verified: true, email: "ada@example.org", wallet_balance_kobo: 150000, paid_this_month: 45,
} }) } }));
vi.mock("@/api/bank-details", () => ({ getBankDetails: bank }));
vi.mock("@/api/payments-storefront", async importOriginal => ({
  ...await importOriginal<typeof import("@/api/payments-storefront")>(), getStorefront: store,
}));
vi.mock("../phone-number-section", () => ({ PhoneNumberSection: () => <p>Phone settings</p> }));
vi.mock("../bank-details-form", () => ({ BankDetailsForm: ({ mode }: { mode: string }) => <p>{mode} form</p> }));
vi.mock("../team-management-section", () => ({ TeamManagementSection: () => <p>Team settings</p> }));
vi.mock("../logo-upload", () => ({ LogoUpload: () => null, StorefrontCoverUpload: () => null }));
vi.mock("../merchant-verification-section", () => ({ MerchantVerificationSection: () => <p>Verification form</p> }));
vi.mock("../ai-preferences-section", () => ({ AIPreferencesSection: () => <p>AI settings</p> }));

beforeEach(() => {
  vi.clearAllMocks();
  bank.mockResolvedValue(null);
  store.mockResolvedValue({ enabled: false });
});
afterEach(() => { vi.unstubAllGlobals(); });

function setup(hash = "", desktop = false) {
  vi.stubGlobal("matchMedia", () => ({ matches: desktop, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  window.history.replaceState(null, "", `/dashboard/settings${hash}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><SettingsPage /></QueryClientProvider>);
}

it("opens one mobile screen and restores focus when returning to the menu", async () => {
  setup();
  expect(screen.queryByRole("region")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "WhatsApp" }));
  expect(await screen.findByText("Phone settings")).toBeVisible();
  expect(screen.getByRole("heading", { name: "WhatsApp" })).toHaveFocus();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(window.location.hash).toBe("#whatsapp");
  fireEvent.click(screen.getByRole("link", { name: "Back to settings" }));
  expect(await screen.findByRole("link", { name: "WhatsApp" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(logout).toHaveBeenCalledOnce();
});

it("keeps a desktop sidebar with the current screen marked and responds to history", async () => {
  setup("", true);
  expect(await screen.findByText("a•••@example.org")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Show email" }));
  expect(screen.getByText("ada@example.org")).toBeVisible();
  expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("Personal profile");
  expect(screen.queryByText("Back to settings")).toBeNull();
  expect(screen.queryByRole("link", { name: /Team|Storefront|Billing|Bank account|Online payments|Business name/ })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "WhatsApp" }));
  expect(await screen.findByText("Phone settings")).toBeVisible();
  expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("WhatsApp");
  window.history.back();
  await waitFor(() => expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("Personal profile"));
});

it.each([
  ["profile", "a•••@example.org"], ["logo", "Business logo"], ["bank-details", "bank form"],
  ["security", "Report unfamiliar activity"], ["notifications", "Business nudges"],
  ["bank", "bank form"], ["business", "business form"], ["business-profile", "business form"],
  ["business-name", "business form"], ["verification", "Verification form"],
  ["merchant-verification", "Verification form"], ["team", "Team settings"],
  ["advanced", "AI settings"], ["ai-controls", "AI settings"], ["privacy", "AI settings"],
  ["delete-account", "Contact support"],
])("routes #%s to a focused screen", async (hash, text) => {
  setup(`#${hash}`);
  expect(await screen.findByText(text)).toBeVisible();
  const screens = screen.getAllByRole("region").filter(region => region.getAttribute("aria-labelledby") === "settings-heading");
  expect(screens).toHaveLength(1);
  expect(screens[0]).toContainElement(screen.getByText(text));
});

it.each(["subscription", "billing", "wallet"])("redirects #%s to the sole wallet", async hash => {
  setup(`#${hash}`);
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard/billing/purchase"));
});

it("keeps history alongside the top-up form", async () => {
  render(<QueryClientProvider client={new QueryClient()}><WalletPage /></QueryClientProvider>);
  expect(await screen.findByText("Wallet balance")).toBeVisible();
  expect(await screen.findByText("45 paid this month (Lagos time).")).toBeVisible();
  expect(screen.getByText(/Online invoices: 0.45%/)).toBeVisible();
  expect(screen.getByText(/would take ₦50/)).toBeVisible();
  expect(screen.getByRole("link", { name: "View payment history" })).toHaveAttribute("href", "/dashboard/subscription/history");
});

it("gates payments on a complete bank account without fetching the storefront", async () => {
  setup("#online-payments");
  expect(await screen.findByRole("button", { name: "Enable online payments" })).toBeDisabled();
  expect(screen.getByRole("link", { name: /bank account/ })).toHaveAttribute("href", "#bank");
  expect(store).not.toHaveBeenCalled();
  expect(screen.queryByText("Verification form")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: /identity verification/ }));
  expect(await screen.findByText("Verification form")).toBeVisible();
  expect(screen.queryByText("Enable online payments")).toBeNull();
});

it("requires an explicit review even with complete bank details", async () => {
  bank.mockResolvedValue({ bank_name: "Bank", account_name: "Ada", account_number: "1234567890" });
  setup("#online-payments");
  const enable = await screen.findByRole("button", { name: "Enable online payments" });
  expect(screen.getByRole("link", { name: "Manage bank account" })).toHaveAttribute("href", "#bank");
  expect(enable).toBeDisabled();
  const terms = screen.getByText("Review limits, fees & payout terms").closest("details");
  expect(terms).not.toHaveAttribute("open");
  expect(terms).toHaveTextContent("₦400,000 per order");
  expect(screen.getByText(/Online invoice fee: 1% when paid/)).toBeVisible();
  const accept = screen.getByRole("checkbox", { name: /I accept the online collection limits/ });
  fireEvent.click(accept);
  expect(enable).toBeEnabled();
  fireEvent.click(accept);
  expect(enable).toBeDisabled();
});

it("does not mistake a payment status error for off", async () => {
  bank.mockRejectedValue(new Error("offline"));
  setup("#online-payments");
  expect(await screen.findByRole("alert")).toHaveTextContent("not confirmed");
  expect(screen.queryByText("Enable online payments")).toBeNull();
});

it.each(["storefront", "delivery", "visibility", "storefront-details"])("redirects #%s without mounting the store editor", async hash => {
  setup(`#${hash}`);
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard/storefront" + (hash === "storefront" ? "" : `#${hash}`)));
  expect(store).not.toHaveBeenCalled();
  expect(screen.queryByText("Invoice links & storefront checkout")).toBeNull();
  expect(screen.queryByText("Verification form")).toBeNull();
});
