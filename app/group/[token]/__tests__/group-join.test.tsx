import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GroupJoin } from "../group-join";

const group = {
  title: "Tolu & Femi asoebi", description: "Gold lace", unit_price: "15000.00", options: ["Gold", "Wine"],
  deadline: null, deadline_label: null, state: "open", organiser_name: "Tolu",
  store: { name: "Ada Fabrics", slug: "ada" }, joined: 3, available: null,
};
const token = "g".repeat(32);

beforeEach(() => window.localStorage.clear());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("joins with an option and shows the member's own pay link", async () => {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/join")) {
      return Response.json({
        member_id: 9, invoice_id: "INV-9", pay_url: "https://suoops.com/pay/INV-9", amount: "30000.00",
        quantity: 2, option: "Wine", status: "unpaid", already_joined: false, sent: JSON.parse(String(init?.body)),
      }, { status: 201 });
    }
    return Response.json(group);
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<GroupJoin token={token} />);
  expect(await screen.findByRole("heading", { name: "Tolu & Femi asoebi" })).toBeVisible();
  expect(screen.getByText(/3 people have joined/)).toBeVisible();

  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Bisi" } });
  fireEvent.change(screen.getByLabelText("Phone number (WhatsApp)"), { target: { value: "08031234567" } });
  fireEvent.change(screen.getByLabelText("Option"), { target: { value: "Wine" } });
  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "2" } });
  expect(screen.getByText("₦30,000")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Join and get my invoice" }));

  expect(await screen.findByRole("link", { name: "Pay ₦30,000" })).toHaveAttribute("href", "https://suoops.com/pay/INV-9");
  const [url, init] = fetchMock.mock.calls.find(([called]) => called.endsWith("/join"))!;
  expect(url).toContain(`/public/group/${token}/join`);
  expect(JSON.parse(String(init?.body))).toEqual({ name: "Bisi", phone: "08031234567", email: null, option: "Wine", quantity: 2 });
  expect(JSON.parse(window.localStorage.getItem(`suoops:group:${token}`)!)).toMatchObject({ invoice_id: "INV-9" });
});

it("shows the server's reason when a join is refused", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/join")
    ? Response.json({ detail: "Only 1 left" }, { status: 409 })
    : Response.json({ ...group, options: [] })));
  render(<GroupJoin token={token} />);
  fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "Bisi" } });
  fireEvent.change(screen.getByLabelText("Phone number (WhatsApp)"), { target: { value: "08031234567" } });
  fireEvent.click(screen.getByRole("button", { name: "Join and get my invoice" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 left");
});

it("explains when the group is closed or the link is wrong", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...group, state: "closed" })));
  const { unmount } = render(<GroupJoin token={token} />);
  expect(await screen.findByText(/This group order has closed/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Join and get my invoice" })).toBeNull();
  unmount();

  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ detail: "Not found" }, { status: 404 })));
  render(<GroupJoin token={token} />);
  expect(await screen.findByRole("heading", { name: "Group order not found" })).toBeVisible();
});
