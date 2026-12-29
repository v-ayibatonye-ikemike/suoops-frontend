import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import TicketPage from "../page";

const ticket = {
  code: "ABCDEFGHJKMNPQRSTVWX", display_code: "ABCD-EFGH-JKMN-PQRS-TVWX", status: "valid", checked_in_at: null,
  holder_first_name: "Ada", seq: 1, event_name: "Lagos Jazz Night", starts_at: "2030-06-15T18:00:00+00:00",
  ends_at: null, starts_label: "Sat 15 Jun 2030, 7:00 PM", venue: "Terra Kulture", online_url: null,
  organiser: "Ada Events", store_slug: "ada-events", qr_png: "data:image/png;base64,AAAA",
};

afterEach(() => vi.unstubAllGlobals());

async function show(response: Response) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  render(await TicketPage({ params: Promise.resolve({ code: ticket.code }) }));
}

it("shows the event, holder first name, QR and valid status", async () => {
  await show(Response.json(ticket));
  expect(screen.getByRole("heading", { level: 1, name: "Lagos Jazz Night" })).toBeVisible();
  expect(screen.getByText("Ada")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Valid");
  expect(screen.getByRole("img", { name: "Ticket QR code" })).toHaveAttribute("src", ticket.qr_png);
  expect(screen.getByText(ticket.display_code)).toBeVisible();
});

it("shows when a ticket was checked in", async () => {
  await show(Response.json({ ...ticket, status: "checked_in", checked_in_at: "2030-06-15T18:30:00+00:00" }));
  expect(screen.getByRole("status")).toHaveTextContent(/Checked in · .*15 Jun/);
});

it("hides the QR for a void ticket", async () => {
  await show(Response.json({ ...ticket, status: "void", qr_png: null }));
  expect(screen.getByRole("status")).toHaveTextContent("Not valid");
  expect(screen.queryByRole("img")).toBeNull();
});

it("shows not found for an unknown code", async () => {
  await show(new Response(null, { status: 404 }));
  expect(screen.getByRole("heading", { name: "Ticket not found" })).toBeVisible();
});
