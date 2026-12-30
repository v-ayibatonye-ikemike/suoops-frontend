import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MarketingScope } from "@/components/marketing-scope";

const pathname = vi.fn<() => string | null>();
vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));

function renderAt(path: string, scope?: "tags" | "ui") {
  pathname.mockReturnValue(path);
  render(<MarketingScope scope={scope}><span>tag</span></MarketingScope>);
  return screen.queryByText("tag");
}

describe("MarketingScope", () => {
  beforeEach(() => pathname.mockReset());

  it("loads tags on merchant invoice pages so first-invoice conversions fire", () => {
    expect(renderAt("/dashboard/invoices/new", "tags")).not.toBeNull();
  });

  it("never loads tags on customer pay/verify pages", () => {
    expect(renderAt("/pay/abc", "tags")).toBeNull();
    expect(renderAt("/verify", "tags")).toBeNull();
  });

  it.each(["/track/tok", "/ride/tok", "/ticket/CODE", "/group/tok", "/repeat/tok", "/team/accept", "/payments/confirm"])(
    "never loads tags on tokenised buyer page %s",
    (path) => {
      expect(renderAt(path, "tags")).toBeNull();
    },
  );

  it.each(["/tracking-guide", "/team"])("still loads tags on look-alike path %s", (path) => {
    expect(renderAt(path, "tags")).not.toBeNull();
  });

  it("hides marketing UI on invoice pages", () => {
    expect(renderAt("/dashboard/invoices")).toBeNull();
    expect(renderAt("/pricing")).not.toBeNull();
  });
});
