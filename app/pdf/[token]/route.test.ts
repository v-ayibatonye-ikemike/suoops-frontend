import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/config", () => ({ getConfig: () => ({ apiBaseUrl: "https://api.suoops.com" }) }));

const token = "abcdefghijklmnopqrstuv";
const request = new Request(`https://suoops.com/pdf/${token}`);
const params = Promise.resolve({ token });

afterEach(() => vi.unstubAllGlobals());

it("serves the PDF at the branded URL without redirecting to storage or caching it", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("%PDF-1.7", {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="INV-123.pdf"' },
  }));
  vi.stubGlobal("fetch", fetch);
  const response = await GET(request, { params });
  expect(fetch).toHaveBeenCalledWith(`https://api.suoops.com/public/invoices/pdf-share/${token}`,
    expect.objectContaining({ cache: "no-store", redirect: "error" }));
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Location")).toBeNull();
  expect(await response.text()).toBe("%PDF-1.7");
});

it("keeps an expired link unavailable without exposing the upstream response", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("backend detail", { status: 404 })));
  const response = await GET(request, { params });
  expect(response.status).toBe(404);
  expect(await response.text()).toContain("expired or is no longer available");
});
