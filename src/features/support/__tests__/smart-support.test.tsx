import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SupportHome from "../../../../support-suoops/app/support-home";
import ContactPage from "../../../../support-suoops/app/contact/page";
import { SupportWorkspace } from "../support-workspace";
import { SupportErrorBanner } from "../support-error-banner";
import { ErrorSupportNotice } from "../../dashboard/error-support-notice";
import { addSupportDetails, createSupportTicket, getSupportTickets, reportWebIncident } from "@/api/support";
import { askWebAssistant } from "@/api/web-assistant";

vi.mock("@/api/support", () => ({
  getSupportTickets: vi.fn(), createSupportTicket: vi.fn(), addSupportDetails: vi.fn(), reportWebIncident: vi.fn(),
}));
vi.mock("@/api/web-assistant", () => ({ askWebAssistant: vi.fn() }));
vi.mock("@/features/auth/auth-store", () => {
  const state = { accessToken: `test.${btoa(JSON.stringify({ sub: "7" }))}.signature` };
  return { useAuthStore: Object.assign((select: (value: typeof state) => unknown) => select(state), { getState: () => state }) };
});

const ticket = { id: 8, reference: "WEB-8", subject: "Wallet issue", message: "Recorded issue", status: "open", response: null, created_at: "2026-12-08" };

function workspace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><SupportWorkspace /></QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getSupportTickets).mockResolvedValue([]);
  window.history.replaceState({}, "", "/");
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("smart support journeys", () => {
  it("searches actual help content, exposes keyboard-native steps, and recovers from no results", () => {
    render(<SupportHome />);
    fireEvent.change(screen.getByRole("searchbox", { name: /what do you need/i }), { target: { value: "debited" } });
    expect(screen.getByRole("heading", { name: /charged but not credited/i })).toBeInTheDocument();
    expect(screen.getByText(/Do not pay again while/)).toBeInTheDocument();
    expect(screen.getByText("Quick steps").tagName).toBe("SUMMARY");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-such-product-question" } });
    expect(screen.getByText("No exact match yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all guides" }));
    expect(screen.getByText("6 guides to get started")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /My tickets/ })).toHaveAttribute("href", "https://suoops.com/dashboard/support");
  });

  it("shows a real receipt only after persistence and retains details when submission fails", async () => {
    vi.mocked(createSupportTicket).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(ticket);
    workspace();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Wallet issue" } });
    fireEvent.change(screen.getByLabelText("What happened?"), { target: { value: "What I expected" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not confirmed");
    expect(screen.getByLabelText("What happened?")).toHaveValue("What I expected");
    expect(screen.queryByText(/Request recorded:/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByText(/Request recorded:/)).toHaveTextContent("WEB-8");
  });

  it("does not render a different account's cached tickets", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    client.setQueryData(["support-tickets", "99"], [{ ...ticket, subject: "Other account private issue" }]);
    render(<QueryClientProvider client={client}><SupportWorkspace /></QueryClientProvider>);
    await screen.findByText(/No account-linked tickets yet/);
    expect(screen.queryByText("Other account private issue")).not.toBeInTheDocument();
    client.clear();
  });

  it("attaches unresolved assistant details to the same ticket rather than creating another", async () => {
    vi.mocked(askWebAssistant).mockResolvedValue({
      message: "I cannot confidently resolve this.", actions: [], ai_assisted: false,
      notice: "Ticket recorded", support_reference: "WEB-8", support_url: "/dashboard/support",
    });
    vi.mocked(addSupportDetails).mockResolvedValue(ticket);
    workspace();
    fireEvent.change(screen.getByLabelText("What do you need help with?"), { target: { value: "Sync issue" } });
    fireEvent.click(screen.getByRole("button", { name: "Find a next step" }));
    await screen.findByText(/I cannot confidently resolve/);
    expect(screen.getByLabelText("Subject")).toHaveValue("Follow-up: WEB-8");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    fireEvent.change(screen.getByLabelText("What happened?"), { target: { value: "Safe reproduction" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    await waitFor(() => expect(addSupportDetails).toHaveBeenCalledWith(8, "Safe reproduction"));
    expect(createSupportTicket).not.toHaveBeenCalled();
  });

  it("does not claim public submission when the API returns an unsuccessful receipt", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: false }) }));
    render(<ContactPage />);
    fireEvent.change(screen.getByLabelText(/Your Name/), { target: { value: "Test", name: "name" } });
    fireEvent.change(screen.getByLabelText(/Email Address/), { target: { value: "test@example.test", name: "email" } });
    fireEvent.change(screen.getByLabelText(/Category/), { target: { value: "technical", name: "category" } });
    fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Issue", name: "subject" } });
    fireEvent.change(screen.getByLabelText(/Message/), { target: { value: "Steps", name: "message" } });
    fireEvent.submit(screen.getByRole("button", { name: /Send Message/ }).closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("not confirmed");
    expect(screen.queryByText(/Request recorded/)).not.toBeInTheDocument();
  });

  it("never claims automatic reporting succeeded on reporter failure", async () => {
    window.history.replaceState({}, "", "/dashboard/invoices/private?secret=hidden");
    vi.mocked(reportWebIncident).mockRejectedValue(new Error("offline"));
    render(<ErrorSupportNotice />);
    expect(await screen.findByRole("status")).toHaveTextContent("Automatic reporting failed");
    expect(reportWebIncident).toHaveBeenCalledWith("/dashboard/invoices");
    expect(screen.getByRole("link", { name: "Help & tickets" })).toHaveAttribute("href", "/dashboard/support");
  });

  it("shows sanitized server references and provides direct escalation", () => {
    render(<SupportErrorBanner />);
    act(() => window.dispatchEvent(new CustomEvent("suoops:support-error", { detail: "WEB-8" })));
    expect(screen.getByRole("alert")).toHaveTextContent("Ticket recorded: WEB-8");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss support notice" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    act(() => window.dispatchEvent(new CustomEvent("suoops:support-error", { detail: "<secret>" })));
    expect(screen.getByRole("alert")).not.toHaveTextContent("secret");
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
  });

  it("reuses a persisted API ticket instead of reporting the render error twice", async () => {
    window.history.replaceState({}, "", "/dashboard/invoices");
    const error = Object.assign(new Error("Server failed"), {
      isAxiosError: true, response: { status: 503, data: { support_reference: "WEB-8" } },
    });
    render(<ErrorSupportNotice error={error} />);
    expect(await screen.findByRole("status")).toHaveTextContent("Issue recorded: WEB-8");
    expect(reportWebIncident).not.toHaveBeenCalled();
  });
});
