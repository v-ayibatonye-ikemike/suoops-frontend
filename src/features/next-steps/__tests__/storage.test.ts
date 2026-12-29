import { beforeEach, expect, it } from "vitest";

import { loadState, saveState } from "../storage";

beforeEach(() => localStorage.clear());

it("keeps tips users already closed in the old 'Did you know?' card", () => {
  localStorage.setItem("feature-tips-v3-seen", JSON.stringify(["storefront", "currency", "unknown"]));
  expect(Object.keys(loadState(7).dismissed).sort()).toEqual(["open-store", "whatsapp-currency"]);

  localStorage.setItem("feature-tips-v3-dismissed", "true");
  expect(Object.keys(loadState(7).dismissed)).toHaveLength(11);
});

it("stores choices per user and survives broken storage", () => {
  const state = loadState(1);
  saveState(1, { ...state, dismissed: { "add-logo": true } });
  expect(loadState(1).dismissed["add-logo"]).toBe(true);
  expect(loadState(2).dismissed["add-logo"]).toBeUndefined();

  localStorage.setItem("suoops:next-steps:3", "{not json");
  expect(loadState(3).dismissed).toEqual({});
});
