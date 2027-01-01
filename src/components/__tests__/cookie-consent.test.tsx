import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/register" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

import { CookieConsent } from "../cookie-consent";

describe("cookie consent placement", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it.each(["/register", "/login", "/stores"])("does not overlay page content on %s", (pathname) => {
    route.pathname = pathname;
    render(<CookieConsent />);
    expect(screen.getByRole("dialog", { name: "Cookie consent" })).toHaveClass("relative");
    fireEvent.click(screen.getByRole("button", { name: "Essential only" }));
    expect(localStorage.getItem("suoops_cookie_consent")).toBe("denied");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the existing banner and consent choice on the homepage", () => {
    route.pathname = "/";
    render(<CookieConsent />);
    expect(screen.getByRole("dialog", { name: "Cookie consent" })).toHaveClass("fixed");
    fireEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(localStorage.getItem("suoops_cookie_consent")).toBe("granted");
  });

  it.each([["Accept all", "granted"], ["Essential only", "denied"]] as const)(
    "pushes a consent update to gtag on %s",
    (button, choice) => {
      route.pathname = "/";
      const gtag = vi.fn();
      (window as unknown as { gtag?: unknown }).gtag = gtag;
      render(<CookieConsent />);
      fireEvent.click(screen.getByRole("button", { name: button }));
      expect(gtag).toHaveBeenCalledWith("consent", "update", {
        ad_storage: choice,
        ad_user_data: choice,
        ad_personalization: choice,
        analytics_storage: choice,
      });
      delete (window as unknown as { gtag?: unknown }).gtag;
    },
  );
});
