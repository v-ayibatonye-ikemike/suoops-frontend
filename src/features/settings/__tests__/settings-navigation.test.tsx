import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import SettingsPage from "../../../../app/(dashboard)/dashboard/settings/page";

vi.mock("@/api/client", () => ({ apiClient: { get: async () => ({ data: { name: "Ada", phone_verified: true } }) } }));
vi.mock("@/api/bank-details", () => ({ getBankDetails: async () => null }));
vi.mock("@/api/payments-storefront", () => ({ getStorefront: async () => ({ enabled: false }) }));
vi.mock("../phone-number-section", () => ({ PhoneNumberSection: () => <p>Phone settings</p> }));
vi.mock("../profile-section", () => ({ ProfileSection: () => <p>Profile settings</p> }));
vi.mock("../bank-details-form", () => ({ BankDetailsForm: () => <p>Bank settings</p> }));
vi.mock("../subscription-section", () => ({ SubscriptionSection: () => <p>Wallet settings</p> }));
vi.mock("../team-management-section", () => ({ TeamManagementSection: () => <p>Team settings</p> }));
vi.mock("../logo-upload", () => ({ LogoUpload: () => null, StorefrontCoverUpload: () => null }));
vi.mock("../payments-storefront-section", () => ({ PaymentsStorefrontSection: () => <section id="storefront">Storefront settings</section> }));
vi.mock("../ai-preferences-section", () => ({ AIPreferencesSection: () => <p>AI settings</p> }));

beforeEach(() => {
  window.history.replaceState(null, "", "/dashboard/settings");
  Element.prototype.scrollIntoView = vi.fn();
});

function setup(hash = "") {
  window.history.replaceState(null, "", `/dashboard/settings${hash}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><SettingsPage /></QueryClientProvider>);
}

it.each([
  ["Profile", "Profile settings"],
  ["Business setup", "Storefront settings"],
  ["Billing & Wallet", "Wallet settings"],
  ["Team", "Team settings"],
  ["Advanced", "AI settings"],
])("makes the %s tab selectable with a labelled panel", (name, content) => {
  setup();
  fireEvent.click(screen.getByRole("tab", { name }));
  expect(screen.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel", { name })).toHaveTextContent(content);
});

it.each(["#subscription", "#billing"])("opens the wallet from the %s deep link", (hash) => {
  setup(hash);
  expect(screen.getByRole("tab", { name: "Billing & Wallet" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByText("Wallet settings")).toBeVisible();
});

it("keeps a manually selected tab when the page is reloaded", () => {
  setup();
  fireEvent.click(screen.getByRole("tab", { name: "Advanced" }));
  expect(window.location.hash).toBe("#advanced");
});

it("supports arrow, Home and End keyboard navigation with focus", () => {
  setup();
  const profile = screen.getByRole("tab", { name: "Profile" });
  profile.focus();
  fireEvent.keyDown(profile, { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: "Business setup" })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "End" });
  expect(screen.getByRole("tab", { name: "Advanced" })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
  expect(profile).toHaveFocus();
  fireEvent.keyDown(profile, { key: "Home" });
  expect(profile).toHaveAttribute("aria-selected", "true");
});

it("scrolls to a new deep link even when it stays within Business setup", async () => {
  setup("#logo");
  const scroll = vi.mocked(Element.prototype.scrollIntoView);
  scroll.mockClear();
  window.history.replaceState(null, "", "#storefront");
  fireEvent(window, new HashChangeEvent("hashchange"));
  await waitFor(() => expect(scroll).toHaveBeenCalledOnce());
  expect(scroll.mock.instances[0]).toBe(screen.getByText("Storefront settings"));
});
