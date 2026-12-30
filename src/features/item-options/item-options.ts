import type {
  CheckoutQuestion, ItemChoices, OptionGroup, OptionTemplate,
} from "./types";

export const MAX_GROUPS = 10;
export const MAX_CHOICES = 30;
export const MAX_QUESTIONS = 10;
export const MAX_ANSWER = 300;

interface Configurable {
  name: string;
  option_groups?: OptionGroup[] | null;
  checkout_questions?: CheckoutQuestion[] | null;
}

export const emptyChoices = (): ItemChoices => ({ options: {}, answers: {} });

export function hasOptions(product: Pick<Configurable, "option_groups" | "checkout_questions">): boolean {
  return Boolean(product.option_groups?.length || product.checkout_questions?.length);
}

const money = (value: string | number | undefined) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Sum of picked add-ons in naira. Display only: the server prices every order. */
export function addOnTotal(groups: OptionGroup[] | null | undefined, choices: ItemChoices): number {
  let total = 0;
  for (const group of groups ?? []) {
    const picked = new Set(choices.options[group.id ?? ""] ?? []);
    for (const choice of group.choices) if (picked.has(choice.id ?? "")) total += money(choice.price);
  }
  return Math.round(total * 100) / 100;
}

export function unitPrice(base: number, groups: OptionGroup[] | null | undefined, choices: ItemChoices): number {
  return Math.round((base + addOnTotal(groups, choices)) * 100) / 100;
}

/** Toggle a choice: single groups replace, multi groups add/remove (respecting the max). */
export function pick(choices: ItemChoices, group: OptionGroup, choiceId: string): ItemChoices {
  const id = group.id ?? "";
  const current = choices.options[id] ?? [];
  let next: string[];
  if (group.type === "single") {
    next = current[0] === choiceId && !group.required ? [] : [choiceId];
  } else if (current.includes(choiceId)) {
    next = current.filter((c) => c !== choiceId);
  } else {
    if (group.max && current.length >= group.max) return choices;
    next = [...current, choiceId];
  }
  return { ...choices, options: { ...choices.options, [id]: next } };
}

export function answer(choices: ItemChoices, questionId: string, value: string): ItemChoices {
  return { ...choices, answers: { ...choices.answers, [questionId]: value } };
}

const clean = (value: string) => value.replace(/[\x00-\x1f\x7f]+/g, " ").replace(/\s+/g, " ").trim();

/** Same checks as the server, so the buyer sees the problem before sending. */
export function choicesError(
  product: Configurable, choices: ItemChoices, opts: { hasPhoto?: boolean; today?: string } = {},
): string | null {
  for (const group of product.option_groups ?? []) {
    const n = (choices.options[group.id ?? ""] ?? []).length;
    if (group.required && n === 0) return `Choose ${group.name}.`;
    if (group.type === "multi" && n > 0 && group.min && n < group.min) return `Choose at least ${group.min} for ${group.name}.`;
    if (group.type === "multi" && group.max && n > group.max) return `Choose at most ${group.max} for ${group.name}.`;
  }
  for (const question of product.checkout_questions ?? []) {
    if (question.type === "photo") {
      if (question.required && opts.hasPhoto === false) return `Add a photo for “${question.label}”.`;
      continue;
    }
    const value = clean(choices.answers[question.id ?? ""] ?? "");
    if (!value) {
      if (question.required) return `Answer “${question.label}”.`;
      continue;
    }
    if (question.type === "date" && opts.today && value < opts.today) return `Choose a date for “${question.label}” from today.`;
    if (question.type === "choice" && !(question.choices ?? []).some((c) => c.toLowerCase() === value.toLowerCase())) {
      return `Choose an answer for “${question.label}”.`;
    }
    if (value.length > MAX_ANSWER) return `Keep “${question.label}” under ${MAX_ANSWER} characters.`;
  }
  return null;
}

/** Cart line body for the API: only what the buyer picked, never prices. */
export function toPayload(product: Configurable, choices: ItemChoices) {
  const options = (product.option_groups ?? [])
    .map((group) => ({ group_id: group.id ?? "", choice_ids: choices.options[group.id ?? ""] ?? [] }))
    .filter((entry) => entry.group_id && entry.choice_ids.length);
  const answers = (product.checkout_questions ?? [])
    .filter((q) => q.type !== "photo")
    .map((q) => ({ question_id: q.id ?? "", value: clean(choices.answers[q.id ?? ""] ?? "") }))
    .filter((entry) => entry.question_id && entry.value);
  return { ...(options.length && { options }), ...(answers.length && { answers }) };
}

/** Short summary for the cart, e.g. "8 inch, Vanilla · Inscription: Happy 5th". */
export function describeChoices(product: Configurable, choices: ItemChoices): string {
  const picked = (product.option_groups ?? []).flatMap((group) => {
    const ids = new Set(choices.options[group.id ?? ""] ?? []);
    return group.choices.filter((c) => ids.has(c.id ?? "")).map((c) => c.name);
  });
  const answers = (product.checkout_questions ?? [])
    .filter((q) => q.type !== "photo" && clean(choices.answers[q.id ?? ""] ?? ""))
    .map((q) => `${q.label}: ${clean(choices.answers[q.id ?? ""] ?? "")}`);
  return [picked.join(", "), ...answers].filter(Boolean).join(" · ");
}

// ── Seller's options builder ────────────────────────────────────────────────

export const newChoice = () => ({ name: "", price: "0" });
export const newGroup = (): OptionGroup => ({ name: "", type: "single", required: true, choices: [newChoice()] });
export const newQuestion = (): CheckoutQuestion => ({ label: "", type: "text", required: false });

/** Copy a template so edits don't change the shared defaults; ids are assigned by the server. */
export function fromTemplate(template: OptionTemplate) {
  return {
    groups: template.groups.map((g) => ({ ...g, id: undefined, choices: g.choices.map((c) => ({ ...c, id: undefined })) })),
    questions: template.questions.map((q) => ({ ...q, id: undefined })),
  };
}

/** Problems the server would reject, in plain words. */
export function builderError(groups: OptionGroup[], questions: CheckoutQuestion[]): string | null {
  if (groups.length > MAX_GROUPS) return `Add up to ${MAX_GROUPS} options.`;
  if (questions.length > MAX_QUESTIONS) return `Ask up to ${MAX_QUESTIONS} questions.`;
  const names = new Set<string>();
  for (const group of groups) {
    const name = group.name.trim();
    if (!name) return "Give each option a name, like Size or Flavour.";
    if (names.has(name.toLowerCase())) return "Each option needs a different name.";
    names.add(name.toLowerCase());
    const choices = group.choices.filter((c) => c.name.trim());
    if (!choices.length) return `Add at least one choice for ${name}.`;
    if (choices.length > MAX_CHOICES) return `${name}: add up to ${MAX_CHOICES} choices.`;
    if (new Set(choices.map((c) => c.name.trim().toLowerCase())).size !== choices.length) {
      return `${name}: each choice needs a different name.`;
    }
    if (choices.some((c) => !Number.isFinite(Number(c.price)) || Number(c.price) < 0)) {
      return `${name}: extra prices must be 0 or more.`;
    }
    if (group.type === "multi" && group.min && group.max && group.min > group.max) {
      return `${name}: minimum picks can't be more than maximum picks.`;
    }
  }
  if (questions.some((q) => !q.label.trim())) return "Write each question, like “Inscription on cake”.";
  for (const q of questions.filter((item) => item.type === "choice")) {
    const answers = (q.choices ?? []).map((c) => c.trim()).filter(Boolean);
    if (answers.length < 2) return `${q.label.trim()}: add at least 2 answers to choose from.`;
    if (new Set(answers.map((c) => c.toLowerCase())).size !== answers.length) return `${q.label.trim()}: each answer needs to be different.`;
  }
  if (questions.filter((q) => q.type === "photo").length > 1) return "Ask for at most one photo per item.";
  return null;
}

/** Trimmed values ready to save; empty lists become null so plain items stay plain. */
export function cleanForSave(groups: OptionGroup[], questions: CheckoutQuestion[]) {
  const option_groups = groups.map((g) => ({
    ...g,
    name: g.name.trim(),
    min: g.type === "multi" ? g.min || null : null,
    max: g.type === "multi" ? g.max || null : null,
    choices: g.choices.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim(), price: String(Number(c.price) || 0) })),
  }));
  const checkout_questions = questions.map((q) => ({
    ...q,
    label: q.label.trim(),
    choices: q.type === "choice" ? (q.choices ?? []).map((c) => c.trim()).filter(Boolean) : null,
  }));
  return {
    option_groups: option_groups.length ? option_groups : null,
    checkout_questions: checkout_questions.length ? checkout_questions : null,
  };
}
