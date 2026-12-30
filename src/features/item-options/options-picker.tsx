"use client";

import { useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import { addOnTotal, answer, choicesError, emptyChoices, pick } from "./item-options";
import type { CheckoutQuestion, ItemChoices, OptionGroup } from "./types";

export interface PickableProduct {
  id: number;
  name: string;
  price: number | null;
  option_groups?: OptionGroup[] | null;
  checkout_questions?: CheckoutQuestion[] | null;
}

const naira = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 0 }).format(value);

const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

interface Props {
  product: PickableProduct | null;
  initial?: ItemChoices;
  onClose: () => void;
  onConfirm: (choices: ItemChoices) => void;
}

/** Buyer picks size/flavour/extras and answers questions; the price updates as they choose. */
export function OptionsPicker({ product, initial, onClose, onConfirm }: Props) {
  return (
    <Drawer open={!!product} onClose={onClose} title={product ? `Choose for ${product.name}` : "Choose options"} size="max-w-md">
      {product && <PickerBody key={product.id} product={product} initial={initial} onConfirm={onConfirm} />}
    </Drawer>
  );
}

function PickerBody({ product, initial, onConfirm }: { product: PickableProduct; initial?: ItemChoices; onConfirm: Props["onConfirm"] }) {
  const [choices, setChoices] = useState<ItemChoices>(initial ?? emptyChoices());
  const [showErrors, setShowErrors] = useState(false);
  const today = lagosToday();
  // Photo questions are answered with the reference photo at checkout.
  const error = choicesError(product, choices, { today });
  const price = (product.price ?? 0) + addOnTotal(product.option_groups, choices);

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (error) {
          setShowErrors(true);
          return;
        }
        onConfirm(choices);
      }}
    >
      {(product.option_groups ?? []).map((group) => {
        const picked = choices.options[group.id ?? ""] ?? [];
        const hint = group.type === "single" ? "Choose one" : group.max ? `Choose up to ${group.max}` : "Choose any";
        return (
          <fieldset key={group.id}>
            <legend className="text-sm font-semibold text-slate-900">
              {group.name}{" "}
              <span className="font-normal text-slate-500">· {group.required ? "Required" : "Optional"} · {hint}</span>
            </legend>
            <div className="mt-2 space-y-2">
              {group.choices.map((choice) => {
                const checked = picked.includes(choice.id ?? "");
                const extra = Number(choice.price) || 0;
                return (
                  <label
                    key={choice.id}
                    className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                      checked ? "border-brand-jade bg-brand-jade/5" : "border-slate-200"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type={group.type === "single" ? "radio" : "checkbox"}
                        name={`group-${group.id}`}
                        checked={checked}
                        onChange={() => setChoices((c) => pick(c, group, choice.id ?? ""))}
                        onClick={() => {
                          // Let buyers clear an optional single choice by tapping it again.
                          if (group.type === "single" && checked && !group.required) {
                            setChoices((c) => pick(c, group, choice.id ?? ""));
                          }
                        }}
                      />
                      {choice.name}
                    </span>
                    {extra > 0 && <span className="shrink-0 text-slate-600">+{naira(extra)}</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      {(product.checkout_questions ?? []).map((question) => {
        const id = `answer-${product.id}-${question.id}`;
        if (question.type === "photo") {
          return (
            <p key={question.id} className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              {question.label}{question.required ? " (required)" : ""}: add it as the reference photo when you send your request.
            </p>
          );
        }
        if (question.type === "choice") {
          return (
            <div key={question.id}>
              <label htmlFor={id} className="mb-1 block text-sm font-semibold text-slate-900">
                {question.label} <span className="font-normal text-slate-500">· {question.required ? "Required" : "Optional"}</span>
              </label>
              <select
                id={id}
                value={choices.answers[question.id ?? ""] ?? ""}
                onChange={(e) => setChoices((c) => answer(c, question.id ?? "", e.target.value))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
              >
                <option value="">Choose…</option>
                {(question.choices ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
          );
        }
        return (
          <div key={question.id}>
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-slate-900">
              {question.label} <span className="font-normal text-slate-500">· {question.required ? "Required" : "Optional"}</span>
            </label>
            <input
              id={id}
              type={question.type === "date" ? "date" : "text"}
              min={question.type === "date" ? today : undefined}
              maxLength={300}
              value={choices.answers[question.id ?? ""] ?? ""}
              onChange={(e) => setChoices((c) => answer(c, question.id ?? "", e.target.value))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
            />
          </div>
        );
      })}

      {showErrors && error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white"
      >
        Add · {naira(price)}
      </button>
      <p className="text-center text-xs text-slate-500">The seller&apos;s store confirms the final price.</p>
    </form>
  );
}
