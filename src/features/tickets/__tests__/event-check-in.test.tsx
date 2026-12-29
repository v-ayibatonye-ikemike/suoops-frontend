import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import { EventCheckIn } from "../event-check-in";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

const event = {
  product_id: 7, name: "Lagos Jazz Night", price: "5000.00", starts_at: "2030-06-15T18:00:00+00:00", ends_at: null,
  starts_label: "Sat 15 Jun 2030, 7:00 PM", venue: "Terra Kulture", online_url: null, remaining: 40,
  sale_state: "on_sale", sold: 2, checked_in: 1,
};
const attendees = [
  { code: "ABCD-EFGH-JKMN-PQRS-TVWX", holder_name: "Ada Obi", phone: null, email: null, invoice_id: "INV-1", seq: 1,
    status: "checked_in", issued_at: null, checked_in_at: "2030-06-15T18:30:00+00:00" },
  { code: "BCDE-FGHJ-KMNP-QRST-VWXY", holder_name: "Ada Obi", phone: null, email: null, invoice_id: "INV-1", seq: 2,
    status: "valid", issued_at: null, checked_in_at: null },
];

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><EventCheckIn productId={7} /></QueryClientProvider>);
}

describe("event check-in", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { event, items: attendees } });
  });

  it("falls back to manual entry without BarcodeDetector and shows counts and attendees", async () => {
    setup();
    expect(await screen.findByLabelText("Attendance counts")).toHaveTextContent("2 sold · 1 checked in · 40 left");
    expect(screen.getByText(/can’t scan QR codes/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Scan with camera" })).toBeNull();
    expect(screen.getByText(/Checked in 15 Jun 2030/)).toBeVisible();
    expect(screen.getByText("Not yet")).toBeVisible();
  });

  it.each([
    [{ result: "valid", holder_name: "Ada Obi", code: "BCDE", seq: 2, checked_in_at: "2030-06-15T18:31:00+00:00" }, "Valid — checked in"],
    [{ result: "already_used", holder_name: "Ada Obi", code: "ABCD", seq: 1, checked_in_at: "2030-06-15T18:30:00+00:00" }, "Already used"],
    [{ result: "wrong_event", holder_name: "Tolu", code: "ZZZZ", seq: 1, event_name: "Comedy Night" }, "Wrong event"],
    [{ result: "not_found" }, "Ticket not found"],
  ])("submits a typed code and shows %#", async (response, title) => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValue({ data: response });
    setup();
    await user.type(screen.getByLabelText("Ticket code"), "bcde-fghj");
    await user.click(screen.getByRole("button", { name: "Check in" }));
    expect(apiClient.post).toHaveBeenCalledWith("/tickets/events/7/check-in", { code: "bcde-fghj" });
    const status = await screen.findByText(title);
    expect(status).toBeVisible();
    if (response.result === "already_used") expect(screen.getByText(/· checked in 15 Jun 2030/)).toBeVisible();
    if (response.result === "wrong_event") expect(screen.getByText(/for Comedy Night/)).toBeVisible();
    await waitFor(() => expect(screen.getByLabelText("Ticket code")).toHaveValue(""));
  });

  it("undoes a mistaken check-in from the attendee list so the ticket can be scanned again", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValue({ data: { result: "undone", holder_name: "Ada Obi" } });
    setup();
    await user.click(await screen.findByRole("button", { name: "Undo check-in for Ada Obi ticket #1" }));
    expect(apiClient.post).toHaveBeenCalledWith("/tickets/events/7/check-in/undo", { code: "ABCD-EFGH-JKMN-PQRS-TVWX" });
    expect(await screen.findByText(/Check-in undone for Ada Obi/)).toBeVisible();
  });
});
