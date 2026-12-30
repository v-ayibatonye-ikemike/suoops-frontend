import {
  BedDouble,
  Bike,
  Briefcase,
  CakeSlice,
  Camera,
  Car,
  Footprints,
  Hotel,
  Scissors,
  Shirt,
  ShoppingBag,
  Smartphone,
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

/** Optional tools that only some businesses need in their menu. */
export const MENU_TOOLS = ["stays", "job_cards", "quotes", "board", "deliveries"] as const;
export type MenuTool = (typeof MENU_TOOLS)[number];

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
  /** Optional tools shown in the menu by default. Everything else stays hidden until used or turned on. */
  tools: readonly MenuTool[];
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
      "Take a deposit to hold the slot. Reminders go out before the appointment, and customers can confirm, change or cancel.",
      "Remind customers when it's time for their next retouch or haircut.",
    ],
    nextSteps: ["bookable-service", "booking-reminders", "rebook-nudges", "open-store", "online-payments"],
    tools: [],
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
    nextSteps: ["track-stock", "open-store", "log-chat-orders", "production-board"],
    optionTemplates: [CAKE, FOOD],
    repeatFriendly: true,
    tools: ["board", "deliveries"],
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
    nextSteps: ["open-store", "log-chat-orders", "group-orders", "production-board"],
    optionTemplates: [FASHION],
    tools: ["board", "deliveries", "quotes"],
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
    nextSteps: ["bookable-service", "booking-reminders", "open-store", "online-payments"],
    tools: ["quotes"],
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
    nextSteps: ["add-stay-unit", "stays-calendar", "stays-calendar-sync", "stay-price-rules", "open-store"],
    tools: ["stays"],
  },
  {
    key: "hotel",
    label: "Hotels & guest houses",
    description: "Hotels, guest houses, inns, lodges and suites",
    icon: Hotel,
    defaultItemType: "stay",
    storefrontCta: "Check availability",
    points: [
      "Give each room a number and see which ones are dirty, being cleaned or ready.",
      "Check guests in and out at the front desk, including walk-ins, in a few taps.",
      "Keep a private guest register and get a nightly occupancy and revenue report.",
    ],
    nextSteps: ["add-stay-unit", "stays-calendar", "hotel-rooms", "hotel-front-desk", "hotel-guest-register", "open-store"],
    tools: ["stays"],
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
    tools: [],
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
    nextSteps: ["bookable-service", "booking-reminders", "send-quote", "job-cards", "order-profit", "open-store"],
    tools: ["job_cards", "quotes"],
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
    nextSteps: ["log-chat-orders", "job-cards", "open-store", "update-order-progress"],
    optionTemplates: [LAUNDRY],
    repeatFriendly: true,
    tools: ["job_cards", "board"],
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
    nextSteps: ["rider-link", "cash-on-delivery", "merchant-statements", "log-chat-orders", "match-bank-alerts"],
    tools: ["deliveries"],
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
    nextSteps: ["track-stock", "open-store", "add-product-photos", "cash-on-delivery"],
    optionTemplates: [FASHION, REFILL],
    repeatFriendly: true,
    tools: ["deliveries"],
  },
  {
    key: "auto_repair",
    label: "Mechanic & auto repair",
    description: "Mechanics, vulcanisers, panel beaters and auto electricians",
    icon: Car,
    defaultItemType: "service",
    storefrontCta: "Book a time",
    points: [
      "Log each car with its plate number, mileage and what the owner complained about.",
      "Send a quote with parts and labour. The owner approves it on their phone before you start.",
      "They follow the repair on a private link and get a message when the car is ready.",
    ],
    nextSteps: ["job-cards", "send-quote", "quote-to-invoice", "invite-team"],
    tools: ["job_cards", "quotes"],
  },
  {
    key: "device_repair",
    label: "Phone & electronics repair",
    description: "Phones, laptops, TVs and gadget repair",
    icon: Smartphone,
    defaultItemType: "service",
    storefrontCta: "Book a time",
    points: [
      "Give every phone or laptop a tag number and record its IMEI or serial, so nothing gets mixed up.",
      "Send a quote and start the repair once the customer approves it.",
      "Customers check progress on a private link instead of calling you all day.",
    ],
    nextSteps: ["job-cards", "send-quote", "quote-to-invoice", "open-store"],
    tools: ["job_cards", "quotes"],
  },
  {
    key: "shoes_leather",
    label: "Shoemakers & leather works",
    description: "Cobblers, shoemakers, bags and leather goods",
    icon: Footprints,
    defaultItemType: "physical",
    storefrontCta: "Order now",
    points: [
      "Tag each pair you collect for repair and note its condition with a photo.",
      "Quote custom orders and take a deposit once the customer agrees.",
      "Customers see when their shoes are ready for pickup.",
    ],
    nextSteps: ["job-cards", "send-quote", "open-store", "log-chat-orders"],
    tools: ["job_cards", "quotes"],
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
    tools: [],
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

export function nicheTools(key: string | null | undefined): readonly MenuTool[] {
  return getNiche(key)?.tools ?? [];
}

/** Repair-type niches whose main daily tool is the job card list. */
const JOB_CARD_FIRST = new Set(["auto_repair", "device_repair", "shoes_leather"]);

export function usesJobCards(key: string | null | undefined): "primary" | "suggested" | null {
  if (!nicheTools(key).includes("job_cards")) return null;
  return JOB_CARD_FIRST.has(key as string) ? "primary" : "suggested";
}

export function usesStays(key: string | null | undefined): boolean {
  return nicheTools(key).includes("stays");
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

export function usesProductionBoard(key: string | null | undefined): boolean {
  return nicheTools(key).includes("board");
}

export function usesDeliveries(key: string | null | undefined): boolean {
  return nicheTools(key).includes("deliveries");
}
