// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCsp, middleware } from "./middleware";

function scriptSrc(csp: string) {
  return csp.split("; ").find((d) => d.startsWith("script-src ")) ?? "";
}

describe("middleware CSP", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sets a per-request nonce with strict-dynamic and passes it to the app", () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = middleware(new NextRequest("https://suoops.com/about"));
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];

    expect(nonce).toBeTruthy();
    expect(scriptSrc(csp)).toContain("'strict-dynamic'");
    expect(scriptSrc(csp)).not.toContain("'unsafe-eval'");
    // Forwarded request headers so Next.js and app/layout.tsx can use the nonce.
    expect(res.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(res.headers.get("x-middleware-request-content-security-policy")).toBe(csp);
    expect(res.headers.get("Strict-Transport-Security")).toContain("max-age=63072000");

    const next = middleware(new NextRequest("https://suoops.com/about"));
    expect(next.headers.get("x-middleware-request-x-nonce")).not.toBe(nonce);
  });

  it("allows unsafe-eval only in development", () => {
    expect(scriptSrc(buildCsp("abc", true))).toContain("'unsafe-eval'");
    expect(scriptSrc(buildCsp("abc", false))).not.toContain("'unsafe-eval'");
  });
});
