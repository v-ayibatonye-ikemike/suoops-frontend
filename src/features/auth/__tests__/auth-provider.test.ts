import { describe, expect, it } from "vitest";

import { needsSessionBootstrap } from "../auth-provider";

describe("needsSessionBootstrap", () => {
  it.each(["/", "/invoice-app", "/register", "/pay/abc", "/store/ada", "/auth/callback"])(
    "skips the session refresh on public route %s",
    (path) => expect(needsSessionBootstrap(path)).toBe(false),
  );

  it.each(["/dashboard", "/dashboard/invoices", "/login", "/team/accept", "/support", "/storefront-x"])(
    "bootstraps the session on %s",
    (path) => expect(needsSessionBootstrap(path)).toBe(true),
  );
});
