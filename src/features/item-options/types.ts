/** Item options (Size, Flavour, Extras...) and checkout questions. Matches the backend `ItemOptionsIn`. */

export interface OptionChoice {
  id?: string;
  name: string;
  /** Add-on in naira; the backend sends it as a string. */
  price: string | number;
}

export interface OptionGroup {
  id?: string;
  name: string;
  /** "single": pick one. "multi": pick several. */
  type: "single" | "multi";
  required: boolean;
  min?: number | null;
  max?: number | null;
  choices: OptionChoice[];
}

export type QuestionType = "text" | "date" | "choice" | "photo";

export interface CheckoutQuestion {
  id?: string;
  label: string;
  type: QuestionType;
  required: boolean;
  /** Answers buyers pick from, for "choice" questions only. */
  choices?: string[] | null;
}

export interface ItemOptionsFields {
  option_groups?: OptionGroup[] | null;
  checkout_questions?: CheckoutQuestion[] | null;
  /** Suggested deposit for manual requests, 10-90. */
  deposit_percent?: number | null;
  allow_repeat?: boolean;
}

/** A ready-made set of options for a kind of business, e.g. a cake's size, flavour and inscription. */
export interface OptionTemplate {
  key: string;
  label: string;
  groups: OptionGroup[];
  questions: CheckoutQuestion[];
  depositPercent?: number;
  allowRepeat?: boolean;
}

/** What the buyer picked for one cart line: choice ids per group, and answers per question. */
export interface ItemChoices {
  options: Record<string, string[]>;
  answers: Record<string, string>;
}

/** One picked option/answer as stored on an order line (seller inbox, tracking page). */
export interface LineOption { group: string; choices: string[]; price: string }
export interface LineAnswer { question: string; value: string; type?: QuestionType }

export type RepeatInterval = "daily" | "weekly" | "biweekly" | "monthly";

export const REPEAT_LABELS: Record<RepeatInterval, string> = {
  daily: "Every day",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};
