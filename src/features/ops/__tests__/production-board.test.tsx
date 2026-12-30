import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { dueText, lagosToday } from "../labels";
import { ProductionBoard } from "../production-board";
import type { Board, BoardItem } from "../types";

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
vi.mock("@/api/client", () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a),
  put: (...a: unknown[]) => put(...a) } }));
const role = { isAdmin: true };
vi.mock("@/features/settings/use-team-role", () => ({ useTeamRole: () => role }));

const item = (overrides: Partial<BoardItem>): BoardItem => ({
  key: "order:1", kind: "order", id: 1, title: "Ada", summary: "Agbada × 1", amount: "50000.00", source: "store",
  fulfilment_method: "pickup", status_label: "Invoice sent", due_at: null, days_left: 0, due_bucket: "today",
  stage: "todo", at_risk: false, overdue: false, payment: "deposit_paid", cod: false, moves: ["in_progress", "ready", "done"],
  blocked_reason: null, assignee: null, members: null, invoice_needed: null, merchant_id: null, ...overrides,
});

const board: Board = {
  today: "2026-01-05",
  settings: { at_risk_days: 2, digest_enabled: true, delivery_code_default: false },
  items: [
    item({ key: "order:2", id: 2, title: "Bola", due_bucket: "overdue", days_left: -2, overdue: true, at_risk: true }),
    item({}),
    item({ key: "group:3", kind: "group", id: 3, title: "Wedding asoebi", amount: null, payment: "part_paid",
      due_bucket: "later", days_left: 9, moves: ["in_progress", "ready", "done"],
      members: { joined: 2, paid: 1, quantity: 3, list: [{ name: "Chi", option: "Blue", quantity: 2, status: "paid" }] } }),
  ],
  counts: { overdue: 1, today: 1, tomorrow: 0, this_week: 0, later: 1, no_date: 0 },
  at_risk: 1,
  people: [{ id: 7, name: "Owner", role: "owner" }, { id: 9, name: "Tunde", role: "member" }],
};

function renderBoard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><ProductionBoard /></QueryClientProvider>);
}

beforeEach(() => {
  get.mockReset().mockResolvedValue({ data: board });
  post.mockReset().mockResolvedValue({ data: { stage: "in_progress" } });
  put.mockReset().mockResolvedValue({ data: { assignee: null } });
  role.isAdmin = true;
});

it("groups jobs by due date with risk and payment badges, and moves a job on tap", async () => {
  renderBoard();
  const overdue = await screen.findByRole("heading", { name: "Overdue (1)" });
  expect(overdue).toBeVisible();
  const bola = screen.getByRole("article", { name: "Bola" });
  expect(within(bola).getByText("2 days late")).toBeVisible();
  expect(within(bola).getByText("At risk: not started")).toBeVisible();
  expect(within(bola).getByText("Deposit paid")).toBeVisible();
  expect(screen.getByText("1 of 2 paid · 3 items")).toBeInTheDocument();

  fireEvent.click(within(screen.getByRole("article", { name: "Ada" })).getByRole("button", { name: "Move to In progress" }));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/ops/board/items/order/1/stage", { stage: "in_progress" }));

  fireEvent.change(within(bola).getByLabelText("Who's on it"), { target: { value: "9" } });
  await waitFor(() => expect(put).toHaveBeenCalledWith("/ops/board/items/order/2/assignee", { user_id: 9 }));
});

it("filters to my jobs, shows steps, and hides assigning from staff", async () => {
  role.isAdmin = false;
  renderBoard();
  await screen.findByRole("heading", { name: "Overdue (1)" });
  expect(screen.queryByLabelText("Who's on it")).toBeNull();
  expect(screen.queryByText("Board settings")).toBeNull();
  fireEvent.change(screen.getByLabelText("Show jobs for"), { target: { value: "me" } });
  await waitFor(() => expect(get).toHaveBeenLastCalledWith("/ops/board", { params: { assignee: "me" } }));
  fireEvent.click(screen.getByRole("button", { name: "By step" }));
  expect(await screen.findByRole("heading", { name: "To do (3)" })).toBeVisible();
});

it("flags jobs without an invoice and invoices the merchant in one tap", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  get.mockResolvedValue({ data: { ...board, items: [
    item({ key: "order:4", id: 4, title: "Delivery for Ada Fabrics", stage: "done", moves: [], payment: "merchant",
      invoice_needed: "merchant_fee", merchant_id: 12 }),
    item({ key: "order:5", id: 5, title: "Kemi", payment: "not_invoiced", invoice_needed: "order" }),
    item({ key: "order:6", id: 6, title: "Waiting rider", payment: "merchant", invoice_needed: "merchant_fee",
      merchant_id: 12, blocked_reason: "Invoice merchant before dispatch." }),
  ] } });
  post.mockResolvedValue({ data: { invoice_id: "INV-9", amount: "4000.00", deliveries: 2, remaining: 0, period: "",
    pay_url: "", sent_to: ["WhatsApp"], suoops_fee: "50.00" } });
  renderBoard();
  const job = await screen.findByRole("article", { name: "Delivery for Ada Fabrics" });
  expect(within(job).getByText("No invoice yet")).toBeVisible();
  expect(within(await screen.findByRole("article", { name: "Waiting rider" }))
    .getByText("Invoice merchant before dispatch")).toBeVisible();
  expect(within(screen.getByRole("article", { name: "Kemi" })).getByRole("button", { name: "Create invoice" })).toBeVisible();
  fireEvent.click(within(job).getByRole("button", { name: "Invoice merchant" }));
  expect(confirm.mock.calls[0][0]).toContain("normal SuoOps invoice fee");
  await waitFor(() => expect(post).toHaveBeenCalledWith("/ops/merchants/12/invoice", {}));
  expect(await within(job).findByText(/Invoice INV-9 .* \(SuoOps fee ₦50/)).toBeVisible();
  confirm.mockRestore();
});

it("hides the invoice action from staff", async () => {
  role.isAdmin = false;
  get.mockResolvedValue({ data: { ...board, items: [item({ invoice_needed: "order" })] } });
  renderBoard();
  expect(await screen.findByText("No invoice yet")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Create invoice" })).toBeNull();
});

it("describes due dates and finds today in Lagos", () => {
  expect(dueText(null)).toBe("No due date");
  expect(dueText(-1)).toBe("1 day late");
  expect(dueText(0)).toBe("Due today");
  expect(dueText(1)).toBe("Due tomorrow");
  expect(dueText(4)).toBe("Due in 4 days");
  expect(lagosToday(new Date("2026-01-05T23:30:00Z"))).toBe("2026-01-06");
});
