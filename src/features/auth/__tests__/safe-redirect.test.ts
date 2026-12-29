import { describe, expect, it } from "vitest";
import { getSafeRedirectPath } from "../safe-redirect";

describe("getSafeRedirectPath", () => {
  it.each([
    ["/dashboard/invoices", "/dashboard/invoices"],
    ["/dashboard?tab=orders#new", "/dashboard?tab=orders#new"],
    ["/store/ada", "/store/ada"],
  ])("keeps same-origin path %s", (input, expected) => {
    expect(getSafeRedirectPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    "//evil.com",
    "/\\evil.com",
    "/%5cevil.com",
    "/%09/evil.com",
    "/\t/evil.com",
    "/%0a/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
  ])("rejects %s", (input) => {
    expect(getSafeRedirectPath(input)).toBe("/dashboard");
  });

  it("uses the provided fallback", () => {
    expect(getSafeRedirectPath("//evil.com", "/login")).toBe("/login");
  });
});
