import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "react-hot-toast";
import { NewInvoiceProvider, useNewInvoiceDrawer } from "../new-invoice-provider";
import { MobileTabBar } from "@/components/dashboard/mobile-tab-bar";
import type { AssistantInvoiceDraft } from "@/api/web-assistant";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("react-hot-toast", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/features/settings/use-team-role", () => ({
  useTeamRole: () => ({ loading: false, error: null, isAdmin: true }),
}));
vi.mock("../whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));
vi.mock("@/features/invoices/invoice-create-form", () => ({
  InvoiceCreateForm: function StubInvoiceForm({ initialDraft }: { initialDraft?: AssistantInvoiceDraft }) {
    const [name, setName] = useState(initialDraft?.customer_name ?? "");
    return <input aria-label="Invoice customer" value={name} onChange={(event) => setName(event.target.value)} />;
  },
}));
vi.mock("@/features/invoices/quick-sale-form", () => ({
  QuickSaleForm: function StubSaleForm() {
    const [amount, setAmount] = useState("");
    return <input aria-label="Paid sale amount" value={amount} onChange={(event) => setAmount(event.target.value)} />;
  },
}));

let drawer: ReturnType<typeof useNewInvoiceDrawer>;
function Controls() {
  drawer = useNewInvoiceDrawer();
  return <button onClick={drawer.open}>New invoice</button>;
}

function setup(hasBank = true, mobile = false) {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], hasBank
    ? { bank_name: "Test bank", account_number: "0123456789", account_name: "Test business" }
    : {});
  client.setQueryData(["bankDetails"], hasBank
    ? { bank_name: "Test bank", account_number: "0123456789", account_name: "Test business", is_configured: true }
    : {});
  render(<QueryClientProvider client={client}>
    <NewInvoiceProvider><Controls />{mobile && <MobileTabBar />}</NewInvoiceProvider>
  </QueryClientProvider>);
}

describe("Global sale entry", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a paid sale directly without a bank account but still gates invoicing", () => {
    setup(false);
    act(() => { expect(drawer.openQuickSale()).toBe(true); });
    expect(screen.getByRole("textbox", { name: "Paid sale amount" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Invoice customer" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Invoice a customer" }));
    expect(screen.getByRole("heading", { name: "Add bank details before invoicing" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Invoice customer" })).not.toBeInTheDocument();
  });

  it("preserves both forms while switching tabs and resets closed entry to the requested mode", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "New invoice" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Invoice customer" }), { target: { value: "Unsaved buyer" } });
    fireEvent.click(screen.getByRole("button", { name: "Walk-in sale (paid)" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Paid sale amount" }), { target: { value: "2500" } });
    fireEvent.click(screen.getByRole("button", { name: "Invoice a customer" }));
    expect(screen.getByRole("textbox", { name: "Invoice customer" })).toHaveValue("Unsaved buyer");
    fireEvent.click(screen.getByRole("button", { name: "Walk-in sale (paid)" }));
    expect(screen.getByRole("textbox", { name: "Paid sale amount" })).toHaveValue("2500");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "New invoice" }));
    expect(screen.getByRole("button", { name: "Invoice a customer" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("textbox", { name: "Invoice customer" })).toHaveValue("");
  });

  it("rejects competing opens synchronously without discarding the active draft", () => {
    setup();
    act(() => {
      drawer.open();
      expect(drawer.openQuickSale()).toBe(false);
      expect(drawer.openDraft({ customer_name: "Other", currency: "NGN", lines: [] })).toBe(false);
    });
    expect(toast.error).toHaveBeenCalledOnce();
    expect(screen.getByRole("textbox", { name: "Invoice customer" })).toHaveValue("");
  });

  it("exposes the same explicit paid-sale entry from the mobile create menu", () => {
    setup(false, true);
    fireEvent.click(screen.getByRole("button", { name: "Create invoice or receipt" }));
    fireEvent.click(screen.getByRole("button", { name: /Record a paid sale/ }));
    expect(screen.getByRole("textbox", { name: "Paid sale amount" })).toBeVisible();
    expect(screen.getByText(/Choose catalogue items to update stock/)).toBeVisible();
  });
});
