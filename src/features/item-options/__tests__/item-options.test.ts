import { describe, expect, it } from "vitest";
import { addOnTotal, builderError, choicesError, cleanForSave, unitPrice } from "../item-options";
import type { CheckoutQuestion, OptionGroup } from "../types";

const size: OptionGroup = {
  id: "g1", name: "Size", type: "single", required: true,
  choices: [{ id: "s", name: "Small", price: "0" }, { id: "l", name: "Large", price: "1500" }],
};
const handover: CheckoutQuestion = { id: "q1", label: "Pickup or delivery", type: "choice", required: true, choices: ["Pickup", "Delivery"] };
const cake = { name: "Cake", option_groups: [size], checkout_questions: [handover] };

describe("item options", () => {
  it("adds option prices to the base price", () => {
    const choices = { options: { g1: ["l"] }, answers: {} };
    expect(addOnTotal([size], choices)).toBe(1500);
    expect(unitPrice(10000, [size], choices)).toBe(11500);
  });

  it("only accepts listed answers for choice questions", () => {
    const base = { options: { g1: ["s"] } };
    expect(choicesError(cake, { ...base, answers: { q1: "delivery" } })).toBeNull();
    expect(choicesError(cake, { ...base, answers: { q1: "Drone" } })).toMatch(/Choose an answer/);
    expect(choicesError(cake, { ...base, answers: {} })).toMatch(/Answer/);
  });

  it("needs two different answers for a choice question and clears choices on other types", () => {
    expect(builderError([], [{ ...handover, choices: ["Pickup", " "] }])).toMatch(/at least 2/);
    expect(builderError([], [{ ...handover, choices: ["Pickup", "pickup"] }])).toMatch(/different/);
    expect(builderError([], [handover])).toBeNull();
    const saved = cleanForSave([], [{ ...handover, choices: [" Pickup ", "Delivery", ""] }, { label: "Note", type: "text", required: false, choices: ["x"] }]);
    expect(saved.checkout_questions?.map(q => q.choices)).toEqual([["Pickup", "Delivery"], null]);
  });
});
