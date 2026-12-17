import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useDashboardRoute } from "../use-dashboard-route";

const route = vi.hoisted(() => ({ path: "/dashboard/settings" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

it("selects only one settings destination on hash changes and history navigation", () => {
  const { result, unmount } = renderHook(useDashboardRoute);
  const paths = ["/dashboard/settings", "/dashboard/settings#online-payments", "/dashboard/business"];
  for (const [hash, event, index] of [
    ["#online-payments", "hashchange", 1], ["#bank", "popstate", 1], ["#verification", "popstate", 1],
    ["#team", "hashchange", 2], ["#logo", "popstate", 2], ["", "hashchange", 0],
  ] as const) {
    act(() => {
      history.replaceState(null, "", route.path + hash);
      window.dispatchEvent(new Event(event));
    });
    expect(paths.filter(result.current.isActive)).toEqual([paths[index]]);
  }
  unmount();
  history.replaceState(null, "", "/");
});
