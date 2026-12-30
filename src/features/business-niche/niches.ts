import {
  BedDouble,
  Bike,
  Briefcase,
  CakeSlice,
  Camera,
  Scissors,
  Shirt,
  ShoppingBag,
  Ticket,
  WashingMachine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { OptionTemplate } from "@/features/item-options/types";

/**
 * The single source of truth for business niches. Keys match the backend
 * (`PUT /users/me/niche`). Add a niche here and every picker, default and
 * suggestion follows; nothing else should hardcode niche keys.
 */

/** What a new item defaults to (the product's `fulfilment_type`). */
export type NicheItemType = "physical" | "service" | "stay";

export interface Niche {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  defaultItemType: NicheItemType;
  /** Main storefront button wording. */
  storefrontCta: string;
  /** What SuoOps does for this kind of business (welcome page). */
  points: readonly string[];
  /** Ids from the next-steps registry, shown first for this niche. */
  nextSteps: readonly string[];
  /** Ready-made option sets offered in the item form, e.g. cake size and flavour. */
  optionTemplates?: readonly OptionTemplate[];
  /** Customers of this niche reorder often, so offer repeat orders. */
  repeatFriendly?: boolean;
}

const choices = (...items: [string, number][]) => items.map(([name, price]) => ({ name, price: String(price) }));

const CAKE: OptionTemplate = {
  key: "cake",
  label: "Cake: size, flavour, message",
  groups: [
    { name: "Size", type: "single", required: true, choices: choices(["6 inch", 0], ["8 inch", 5000], ["10 inch", 12000]) },
    { name: "Flavour", type: "single", required: true, choices: choices(["Vanilla", 0], ["Chocolate", 0], ["Red velvet", 2000]) },
    { name: "Extras", type: "multi", required: false, choices: choices(["Fondant finish", 5000], ["Gift box", 1500], ["Candles", 500]) },
  ],
  questions: [
    { label: "Inscription on cake", type: "text", required: false },
    { label: "Event date", type: "date", required: true },
    { label: "Design photo", type: "photo", required: false },
  ],
  depositPercent: 60,
};

const FOOD: OptionTemplate = {
  key: "food",
  label: "Food: protein, spice, extras",
  groups: [
    { name: "Protein", type: "single", required: true, choices: choices(["Chicken", 0], ["Beef", 0], ["Fish", 500], ["Turkey", 1000]) },
    { name: "Spice level", type: "single", required: false, choices: choices(["Mild", 0], ["Medium", 0], ["Hot", 0]) },
    { name: "Extras", type: "multi", required: false, choices: choices(["Plantain", 500], ["Coleslaw", 400], ["Extra meat", 1500]) },
  ],
  questions: [{ label: "Anything we should know?", type: "text", required: false }],
  allowRepeat: true,
};

const FASHION: OptionTemplate = {
  key: "fashion",
  label: "Clothes: size and colour",
  groups: [
    { name: "Size", type: "single", required: true, choices: choices(["S", 0], ["M", 0], ["L", 0], ["XL", 0], ["XXL", 1000]) },
    { name: "Colour", type: "single", required: true, choices: choices(["Black", 0], ["White", 0], ["Navy", 0]) },
  ],
  questions: [
    { label: "Date you need it", type: "date", required: false },
    { label: "Style photo", type: "photo", required: false },
  ],
};

const LAUNDRY: OptionTemplate = {
  key: "laundry",
  label: "Laundry: starch and express",
  groups: [
    { name: "Extras", type: "multi", required: false, choices: choices(["Extra starch", 0], ["Fold only", 0], ["Express (same day)", 2000]) },
  ],
  questions: [{ label: "Pickup date", type: "date", required: false }],
  allowRepeat: true,
};

const REFILL: OptionTemplate = {
  key: "refill",
  label: "Gas or water refill",
  groups: [
    { name: "Size", type: "single", required: true, choices: choices(["5kg", 0], ["6kg", 1500], ["12.5kg", 9000]) },
  ],
  questions: [],
  allowRepeat: true,
};

export const NICHES: readonly Niche[] = [
  {
    key: "beauty",
    label: "Salons & beauty",
    description: "Hair, beauty, nails and barbers",
    icon: Scissors,
    defaultItemType: "service",
    storefrontCta: "Book a time",
    points: [
      "Your services show a Book button. Customers pick from your free times, so no double bookings.",
      "Set how long each service takes and how many customers you can serve at once.",
      "Take a deposit to hold the slot. Reminders go out before the appointment.",
    ],
    nextSteps: ["bookable-service", "open-store", "online-payments"],
  },
  {
    key: "food",
    label: "Cakes & food",
    description: "Cakes, food and catering",
    icon: CakeSlice,
    defaultItemType: "physical",
    storefrontCta: "Order now",
    points: [
      "Customers choose a cake, upload their design photo and pick a pickup or delivery date.",
      "Ask for a deposit first, then send the balance invoice. SuoOps works out the amounts.",
      "What to prepare today lists every order due, in time order.",
    ],
    nextSteps: ["track-stock", "open-store", "log-chat-orders"],
    optionTemplates: [CAKE, FOOD],
    repeatFriendly: true,
  },
  {
    key: "fashion",
    label: "Fashion & tailoring",
    description: "Tailoring and fashion",
    icon: Shirt,
    defaultItemType: "physical",
    storefrontCta: "Order now",
    points: [
      "Clients send their style photo and the date they need it.",
      "Measurements and preferences stay saved for their next order.",
      "Take a deposit, then collect the balance on pickup.",
    ],
    optionTemplates: [FASHION],
    nextSteps: ["open-store", "log-chat-orders", "group-orders"],
  },
  {
    key: "photo_events",
    label: "Photographers & events",
    description: "Photography and event services",
    icon: Camera,
    defaultItemType: "service",
    storefrontCta: "Book a time",
    points: [
      "Clients book a date and pay a deposit to secure it.",
      "Record part payments as they come in and see the balance at a glance.",
      "The final payment marks the invoice paid and sends a receipt.",
    ],
    nextSteps: ["bookable-service", "open-store", "online-payments"],
  },
  {
    key: "stays",
    label: "Shortlets & hotels",
    description: "Shortlets, hotels and guesthouses",
    icon: BedDouble,
    defaultItemType: "stay",
    storefrontCta: "Check availability",
    points: [
      "Guests pick their check-in and check-out dates and see the full price before they ask.",
      "Booked nights close on your calendar by themselves, so no double bookings.",
      "Caution fees are tracked separately and never counted as income.",
      "Link Airbnb or Booking.com so their bookings block your dates too.",
    ],
    nextSteps: ["add-stay-unit", "stays-calendar", "stays-calendar-sync", "open-store"],
  },
  {
    key: "events",
    label: "Event organisers & tickets",
    description: "Event organisers and ticket sales",
    icon: Ticket,
    defaultItemType: "physical",
    storefrontCta: "Get tickets",
    points: [
      "Sell tickets from your store link. Each ticket gets its own code.",
      "Check guests in at the door so no ticket is used twice.",
      "See who has paid and how many tickets are left.",
    ],
    nextSteps: ["sell-tickets", "open-store", "online-payments"],
  },
  {
    key: "home_services",
    label: "Home services",
    description: "Repairs, cleaning, AC and generator",
    icon: Wrench,
    defaultItemType: "service",
    storefrontCta: "Book a time",
    points: [
      "Customers book a visit within your opening hours, so no double bookings.",
      "Take a deposit before you buy parts, then invoice the balance.",
      "Record what each job cost you to see your real profit.",
    ],
    nextSteps: ["bookable-service", "order-profit", "open-store"],
  },
  {
    key: "laundry",
    label: "Laundry",
    description: "Laundry and dry cleaning",
    icon: WashingMachine,
    defaultItemType: "service",
    storefrontCta: "Order now",
    points: [
      "Customers send their order and pickup date from your store link.",
      "Keep orders from WhatsApp and calls in one list so nothing is forgotten.",
      "Customers follow their order on a private tracking link.",
    ],
    nextSteps: ["log-chat-orders", "open-store", "update-order-progress"],
    optionTemplates: [LAUNDRY],
    repeatFriendly: true,
  },
  {
    key: "logistics",
    label: "Delivery & logistics",
    description: "Delivery and riders",
    icon: Bike,
    defaultItemType: "service",
    storefrontCta: "Order now",
    points: [
      "Your rider shares their location on a private link, so you stop calling.",
      "Log delivery jobs from WhatsApp and calls in one list.",
      "Every invoice has a transfer reference, so you can match bank alerts quickly.",
    ],
    nextSteps: ["rider-link", "log-chat-orders", "match-bank-alerts"],
  },
  {
    key: "retail",
    label: "Online sellers & shops",
    description: "Online sellers and shops",
    icon: ShoppingBag,
    defaultItemType: "physical",
    storefrontCta: "Order now",
    points: [
      "Share picture cards of each product with the price and an order QR code.",
      "Every invoice has a transfer reference, so you can match bank alerts to orders in seconds.",
      "Customers reorder with Order again, and you can see your top customers.",
    ],
    nextSteps: ["track-stock", "open-store", "add-product-photos"],
    optionTemplates: [FASHION, REFILL],
    repeatFriendly: true,
  },
  {
    key: "other",
    label: "Something else",
    description: "Any other kind of business",
    icon: Briefcase,
    defaultItemType: "physical",
    storefrontCta: "Order now",
    points: [
      "Send branded invoices with your bank details in seconds.",
      "Record payments and issue receipts customers trust.",
      "See who still owes you and what you really made.",
    ],
    nextSteps: [],
  },
];

const BY_KEY = new Map(NICHES.map((niche) => [niche.key, niche]));

export const DEFAULT_STOREFRONT_CTA = "Order now";

export function getNiche(key: string | null | undefined): Niche | null {
  return key ? BY_KEY.get(key) ?? null : null;
}

export function isNicheKey(key: unknown): key is string {
  return typeof key === "string" && BY_KEY.has(key);
}

export function defaultItemType(key: string | null | undefined): NicheItemType {
  return getNiche(key)?.defaultItemType ?? "physical";
}

export function storefrontCta(key: string | null | undefined): string {
  return getNiche(key)?.storefrontCta ?? DEFAULT_STOREFRONT_CTA;
}

export function nicheNextSteps(key: string | null | undefined): readonly string[] {
  return getNiche(key)?.nextSteps ?? [];
}

/** Niches whose new items default to stays get the Stays tools up front. */
export function usesStays(key: string | null | undefined): boolean {
  return defaultItemType(key) === "stay";
}

const ALL_TEMPLATES = [CAKE, FOOD, FASHION, LAUNDRY, REFILL] as const;

/** Option templates for the item form: the niche's own first, then the rest. */
export function optionTemplates(key: string | null | undefined): readonly OptionTemplate[] {
  const own = getNiche(key)?.optionTemplates ?? [];
  return [...own, ...ALL_TEMPLATES.filter((t) => !own.includes(t))];
}

/** Niches where customers reorder often (food, laundry, gas and water). */
export function isRepeatFriendly(key: string | null | undefined): boolean {
  return Boolean(getNiche(key)?.repeatFriendly);
}
