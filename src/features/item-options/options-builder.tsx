"use client";

import { Plus, Trash2 } from "lucide-react";
import { optionTemplates } from "@/features/business-niche/niches";
import {
  MAX_CHOICES, MAX_GROUPS, MAX_QUESTIONS, fromTemplate, newChoice, newGroup, newQuestion,
} from "./item-options";
import type { CheckoutQuestion, ItemOptionsFields, OptionGroup, QuestionType } from "./types";

const input =
  "w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade";
const small = "text-xs text-gray-500";

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "text", label: "Short answer" },
  { value: "date", label: "Date" },
  { value: "choice", label: "Pick from a list" },
  { value: "photo", label: "Photo" },
];

interface Props {
  formId: string;
  symbol: string;
  niche?: string | null;
  value: ItemOptionsFields;
  onChange: (patch: ItemOptionsFields) => void;
}

/** Options (Size, Flavour...), questions, deposit and repeat settings for one item. */
export function OptionsBuilder({ formId, symbol, niche, value, onChange }: Props) {
  const groups = value.option_groups ?? [];
  const questions = value.checkout_questions ?? [];
  const setGroups = (next: OptionGroup[]) => onChange({ option_groups: next });
  const setQuestions = (next: CheckoutQuestion[]) => onChange({ checkout_questions: next });
  const updateGroup = (i: number, patch: Partial<OptionGroup>) =>
    setGroups(groups.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const updateQuestion = (i: number, patch: Partial<CheckoutQuestion>) =>
    setQuestions(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const templates = optionTemplates(niche);
  const applyTemplate = (key: string) => {
    const template = templates.find((t) => t.key === key);
    if (!template) return;
    const copy = fromTemplate(template);
    onChange({
      option_groups: [...groups, ...copy.groups].slice(0, MAX_GROUPS),
      checkout_questions: [...questions, ...copy.questions].slice(0, MAX_QUESTIONS),
      ...(template.depositPercent && !value.deposit_percent && { deposit_percent: template.depositPercent }),
      ...(template.allowRepeat && { allow_repeat: true }),
    });
  };

  return (
    <section aria-labelledby={`${formId}-options`} className="space-y-4 rounded-lg border border-gray-100 dark:border-gray-700 p-4">
      <div>
        <h3 id={`${formId}-options`} className="text-sm font-semibold text-gray-900 dark:text-white">
          Choices for buyers (optional)
        </h3>
        <p className={small}>
          Let buyers pick a size, flavour or colour, and answer questions like the message on a cake. Extra prices are added for you.
        </p>
      </div>

      <div>
        <label htmlFor={`${formId}-template`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Start from a template
        </label>
        <select
          id={`${formId}-template`}
          value=""
          onChange={(e) => applyTemplate(e.target.value)}
          className={input}
        >
          <option value="">Choose a template…</option>
          {templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
        <p className={`${small} mt-1`}>You can change every name and price after.</p>
      </div>

      {groups.map((group, gi) => (
        <fieldset key={group.id ?? `g${gi}`} className="space-y-2 rounded-lg bg-gray-50 dark:bg-gray-800 p-3">
          <legend className="sr-only">Option {gi + 1}</legend>
          <div className="flex gap-2">
            <input
              aria-label={`Option ${gi + 1} name`}
              value={group.name}
              maxLength={40}
              placeholder="e.g. Size"
              onChange={(e) => updateGroup(gi, { name: e.target.value })}
              className={input}
            />
            <button
              type="button"
              aria-label={`Remove option ${group.name || gi + 1}`}
              onClick={() => setGroups(groups.filter((_, j) => j !== gi))}
              className="rounded-lg p-2 text-gray-500 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <select
              aria-label={`How many can buyers pick for ${group.name || `option ${gi + 1}`}`}
              value={group.type}
              onChange={(e) => updateGroup(gi, { type: e.target.value as OptionGroup["type"] })}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1 text-sm"
            >
              <option value="single">Pick one</option>
              <option value="multi">Pick any</option>
            </select>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={group.required}
                onChange={(e) => updateGroup(gi, { required: e.target.checked })}
              />
              Must choose
            </label>
            {group.type === "multi" && (
              <label className="flex items-center gap-1">
                Up to
                <input
                  type="number"
                  min={1}
                  max={MAX_CHOICES}
                  value={group.max ?? ""}
                  placeholder="any"
                  onChange={(e) => updateGroup(gi, { max: e.target.value ? Number(e.target.value) : null })}
                  className="w-16 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1 text-sm"
                />
              </label>
            )}
          </div>
          {group.choices.map((choice, ci) => (
            <div key={choice.id ?? `c${ci}`} className="flex gap-2">
              <input
                aria-label={`Choice ${ci + 1} for ${group.name || `option ${gi + 1}`}`}
                value={choice.name}
                maxLength={60}
                placeholder="e.g. 8 inch"
                onChange={(e) => updateGroup(gi, {
                  choices: group.choices.map((c, j) => (j === ci ? { ...c, name: e.target.value } : c)),
                })}
                className={input}
              />
              <div className="relative w-28 shrink-0">
                <span className="pointer-events-none absolute left-2 top-2 text-sm text-gray-500">+{symbol}</span>
                <input
                  aria-label={`Extra price for ${choice.name || `choice ${ci + 1}`}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={choice.price}
                  onChange={(e) => updateGroup(gi, {
                    choices: group.choices.map((c, j) => (j === ci ? { ...c, price: e.target.value } : c)),
                  })}
                  className={`${input} pl-8`}
                />
              </div>
              <button
                type="button"
                aria-label={`Remove ${choice.name || `choice ${ci + 1}`}`}
                disabled={group.choices.length <= 1}
                onClick={() => updateGroup(gi, { choices: group.choices.filter((_, j) => j !== ci) })}
                className="rounded-lg p-2 text-gray-500 hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {group.choices.length < MAX_CHOICES && (
            <button
              type="button"
              onClick={() => updateGroup(gi, { choices: [...group.choices, newChoice()] })}
              className="flex items-center gap-1 text-sm font-medium text-brand-jade hover:underline"
            >
              <Plus className="h-4 w-4" /> Add choice
            </button>
          )}
        </fieldset>
      ))}

      {groups.length < MAX_GROUPS && (
        <button
          type="button"
          onClick={() => setGroups([...groups, newGroup()])}
          className="flex items-center gap-1 text-sm font-medium text-brand-jade hover:underline"
        >
          <Plus className="h-4 w-4" /> Add an option (like Size)
        </button>
      )}

      {questions.map((question, qi) => (
        <div key={question.id ?? `q${qi}`} className="space-y-2 rounded-lg bg-gray-50 dark:bg-gray-800 p-3">
          <div className="flex gap-2">
            <input
              aria-label={`Question ${qi + 1}`}
              value={question.label}
              maxLength={80}
              placeholder="e.g. Inscription on cake"
              onChange={(e) => updateQuestion(qi, { label: e.target.value })}
              className={input}
            />
            <button
              type="button"
              aria-label={`Remove question ${question.label || qi + 1}`}
              onClick={() => setQuestions(questions.filter((_, j) => j !== qi))}
              className="rounded-lg p-2 text-gray-500 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <select
              aria-label={`Answer type for ${question.label || `question ${qi + 1}`}`}
              value={question.type}
              onChange={(e) => {
                const type = e.target.value as QuestionType;
                updateQuestion(qi, { type, choices: type === "choice" ? (question.choices?.length ? question.choices : ["", ""]) : null });
              }}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1 text-sm"
            >
              {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={question.required}
                onChange={(e) => updateQuestion(qi, { required: e.target.checked })}
              />
              Must answer
            </label>
          </div>
          {question.type === "choice" && (
            <div className="space-y-2">
              {(question.choices ?? []).map((choice, ci) => (
                <div key={`a${ci}`} className="flex gap-2">
                  <input
                    aria-label={`Answer ${ci + 1} for ${question.label || `question ${qi + 1}`}`}
                    value={choice}
                    maxLength={60}
                    placeholder={ci === 0 ? "e.g. Pickup" : "e.g. Delivery"}
                    onChange={(e) => updateQuestion(qi, {
                      choices: (question.choices ?? []).map((c, j) => (j === ci ? e.target.value : c)),
                    })}
                    className={input}
                  />
                  <button
                    type="button"
                    aria-label={`Remove answer ${choice || ci + 1}`}
                    disabled={(question.choices ?? []).length <= 2}
                    onClick={() => updateQuestion(qi, { choices: (question.choices ?? []).filter((_, j) => j !== ci) })}
                    className="rounded-lg p-2 text-gray-500 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {(question.choices ?? []).length < 20 && (
                <button
                  type="button"
                  onClick={() => updateQuestion(qi, { choices: [...(question.choices ?? []), ""] })}
                  className="flex items-center gap-1 text-sm font-medium text-brand-jade hover:underline"
                >
                  <Plus className="h-4 w-4" /> Add answer
                </button>
              )}
            </div>
          )}
          {question.type === "photo" && (
            <p className={small}>Buyers attach one photo when they send a request.</p>
          )}
        </div>
      ))}

      {questions.length < MAX_QUESTIONS && (
        <button
          type="button"
          onClick={() => setQuestions([...questions, newQuestion()])}
          className="flex items-center gap-1 text-sm font-medium text-brand-jade hover:underline"
        >
          <Plus className="h-4 w-4" /> Ask a question (like Event date)
        </button>
      )}

      <div>
        <label htmlFor={`${formId}-deposit`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Deposit to ask for (%)
        </label>
        <input
          id={`${formId}-deposit`}
          type="number"
          inputMode="numeric"
          min={10}
          max={90}
          placeholder="No deposit"
          value={value.deposit_percent ?? ""}
          onChange={(e) => onChange({ deposit_percent: e.target.value ? Number(e.target.value) : null })}
          className={input}
        />
        <p className={`${small} mt-1`}>
          Between 10 and 90. We suggest this deposit when you invoice a request, e.g. 60 for custom cakes.
        </p>
      </div>

      <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          className="mt-1"
          checked={Boolean(value.allow_repeat)}
          onChange={(e) => onChange({ allow_repeat: e.target.checked })}
        />
        <span>
          Allow repeat orders
          <span className={`block ${small}`}>
            Buyers can ask for this every day, week, 2 weeks or month. Each repeat creates its own invoice and sends it to the buyer.
            You&apos;ll be charged the SuoOps invoice fee for each one (at least ₦50, or the online fee when they pay online);
            cancelling a repeat invoice doesn&apos;t refund it. If your wallet is too low, the repeat pauses and we tell you.
          </span>
        </span>
      </label>
    </section>
  );
}

/** Deposit must be blank or 10-90. */
export function depositError(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return Number.isInteger(value) && value >= 10 && value <= 90 ? null : "Deposit must be a whole number from 10 to 90%.";
}
