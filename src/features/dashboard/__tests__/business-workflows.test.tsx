import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { LogoUpload } from "@/features/settings/logo-upload";
import { BusinessWorkflowPanel, BusinessWorkflowProvider, useBusinessWorkflow } from "../business-workflows";
import { NewInvoiceProvider } from "../new-invoice-provider";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push }) }));
vi.mock("@/api/client", () => ({ apiClient: { get: async () => ({ data: { id: 42 } }) } }));
vi.mock("../whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));
vi.mock("../bank-details-required-gate", () => ({
  BankDetailsRequiredGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/features/invoices/quick-sale-form", () => ({ QuickSaleForm: () => null }));
vi.mock("@/features/invoices/invoice-create-form", () => ({
  InvoiceCreateForm: function TestInvoiceForm() {
    const { complete } = useBusinessWorkflow();
    return <>
      <button onClick={() => complete("use-product", 11)}>Other product selected</button>
      <button onClick={() => complete("use-product", 12)}>Saved product selected</button>
    </>;
  },
}));

function Actions() {
  const { start, complete } = useBusinessWorkflow();
  return (
    <>
      <button onClick={() => start("tax")}>Start tax</button>
      <button onClick={() => complete("save-tax-profile")}>Profile saved</button>
      <button onClick={() => complete("review-tax-report")}>Report reviewed</button>
      <button onClick={() => complete("download-tax-report")}>PDF opened</button>
      <button onClick={() => start("expenses")}>Start expenses</button>
      <button onClick={() => complete("save-expense")}>Expense saved</button>
      <button onClick={() => start("inventory")}>Start inventory</button>
      <button onClick={() => complete("save-product", 12)}>Product saved</button>
      <button onClick={() => start("branding")}>Start branding</button>
    </>
  );
}

function renderWalkthrough({ logo = false } = {}) {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { id: 42, logo_url: logo ? "/test-logo.png" : null });
  return render(<QueryClientProvider client={client}>
    <BusinessWorkflowProvider>
      <NewInvoiceProvider>
        <BusinessWorkflowPanel />
        <Actions />
        {logo && <LogoUpload />}
      </NewInvoiceProvider>
    </BusinessWorkflowProvider>
  </QueryClientProvider>);
}

beforeEach(() => {
  localStorage.clear();
  push.mockClear();
});

it("lets a merchant review and confirm their saved logo without uploading it again", async () => {
  const user = userEvent.setup();
  renderWalkthrough({ logo: true });
  await user.click(screen.getByText("Start branding"));
  expect(push).toHaveBeenLastCalledWith("/dashboard/settings#logo");
  await user.click(screen.getByRole("button", { name: "Use this saved logo" }));
  expect(screen.getByText("Step 2 of 2")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Confirm my logo" }));
  expect(screen.getByText("Walkthrough complete")).toBeVisible();
});

it("requires tax steps in order and resumes the current step after a refresh", async () => {
  const user = userEvent.setup();
  const first = renderWalkthrough();
  await user.click(screen.getByText("Start tax"));
  expect(push).toHaveBeenLastCalledWith("/dashboard/tax/profile");
  await user.click(screen.getByText("PDF opened"));
  expect(screen.getByText("Step 1 of 3")).toBeVisible();
  await user.click(screen.getByText("Profile saved"));
  expect(push).toHaveBeenLastCalledWith("/dashboard/tax#tax-report");
  first.unmount();
  renderWalkthrough();
  expect(await screen.findByText("Step 2 of 3")).toBeVisible();
  await user.click(screen.getByText("Start tax"));
  expect(screen.getByText("Step 2 of 3")).toBeVisible();
  await user.click(screen.getByText("Report reviewed"));
  expect(screen.getByText("Step 3 of 3")).toBeVisible();
  await user.click(screen.getByText("PDF opened"));
  expect(screen.getByText("Walkthrough complete")).toBeVisible();
});

it("completes the inventory walkthrough from inside the global invoice drawer without sending an invoice", async () => {
  const user = userEvent.setup();
  renderWalkthrough();
  await user.click(screen.getByText("Start inventory"));
  await user.click(screen.getByText("Product saved"));
  await user.click(screen.getByRole("button", { name: "Open web invoice form" }));
  expect(screen.getByText("Step 2 of 2")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Other product selected" }));
  expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Saved product selected" }));
  expect(screen.getByText("Walkthrough complete")).toBeInTheDocument();
});

it("continues from a saved expense to insights without treating navigation as completion", async () => {
  const user = userEvent.setup();
  renderWalkthrough();
  await user.click(screen.getByText("Start expenses"));
  expect(push).toHaveBeenLastCalledWith("/dashboard/expenses");
  expect(screen.getByText("Step 1 of 2")).toBeVisible();
  await user.click(screen.getByText("Expense saved"));
  expect(push).toHaveBeenLastCalledWith("/dashboard/analytics");
  expect(screen.getByText("Step 2 of 2")).toBeVisible();
});
