import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Announcements } from "../announcements";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../auth-context", () => ({ useAdminAuth: () => auth.value }));

const saved = {
  id: 3, subject: "We've made SuoOps better", headline: "This week on SuoOps", body: "Hi {first_name}, lots of improvements.",
  cta_label: "Open SuoOps", cta_url: "https://suoops.com/dashboard", whatsapp_text: null, status: "draft", recipients: 42,
  stats: {}, created_by_email: "tonye@suoops.com", sent_by_email: null, created_at: "2026-12-22T09:00:00Z", sent_at: null,
};

afterEach(() => vi.restoreAllMocks());

it("uploads a described image and places it at the cursor", async () => {
  const url = "https://api.suoops.com/public/announcement-images/0123456789abcdef0123456789abcdef.png";
  const authFetch = vi.fn(async (path: string, init?: RequestInit) =>
    path.endsWith("/images") && init?.body instanceof FormData ? Response.json({ url }, { status: 201 }) : Response.json([]));
  auth.value = { token: "t", authFetch, user: { is_super_admin: true } };
  render(<Announcements />);
  expect(await screen.findByText("No announcements yet.")).toBeVisible();

  const message = screen.getByLabelText<HTMLTextAreaElement>(/^Message/);
  fireEvent.change(message, { target: { value: "Hi Ada,\n\nShare yours" } });
  message.setSelectionRange(7, 7);
  expect(screen.getByLabelText("Add image")).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Image description"), { target: { value: "2026 [results]" } });
  fireEvent.change(screen.getByLabelText("Add image"), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
  await waitFor(() => expect(message.value).toMatch(/^Hi Ada,\n\n!\[2026\s+results\]\(https.*\.png\)\n\nShare yours$/));
});

it("saves, previews and sends to the confirmed number of businesses", async () => {
  const authFetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/admin/announcements") && !init) return Response.json([]);
    if (url.endsWith("/admin/announcements") && init?.method === "POST") return Response.json(saved, { status: 201 });
    if (url.endsWith("/3") && init?.method === "PUT") return Response.json(saved);
    if (url.endsWith("/3/preview")) return Response.json({ html: "<p>Hi Ada</p>", text: "Hi Ada", whatsapp: null });
    if (url.endsWith("/3/send")) return Response.json({ ...saved, status: "sending" });
    return Response.json([saved]);
  });
  auth.value = { token: "t", authFetch, user: { is_super_admin: true } };
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<Announcements />);
  expect(await screen.findByText("No announcements yet.")).toBeVisible();

  const send = screen.getByRole("button", { name: "Send to all businesses" });
  expect(send).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Email subject"), { target: { value: saved.subject } });
  fireEvent.change(screen.getByLabelText("Headline"), { target: { value: saved.headline } });
  fireEvent.change(screen.getByLabelText(/^Message/), { target: { value: saved.body } });
  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(await screen.findByTitle("Email preview")).toHaveAttribute("srcdoc", "<p>Hi Ada</p>");
  expect(screen.getByText(/Will go to/)).toHaveTextContent("Will go to 42 businesses.");

  fireEvent.click(screen.getByRole("button", { name: "Send to all businesses" }));
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith("https://api.suoops.com/admin/announcements/3/send",
    expect.objectContaining({ body: JSON.stringify({ confirm_recipients: 42 }) })));
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("to 42 businesses"));
  expect(await screen.findByText(/Sending started/)).toBeVisible();
});
