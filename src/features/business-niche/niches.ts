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
}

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
    nextSteps: ["track-stock", "open-store", "log-chat-orders", "production-board"],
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

/** Made-to-order niches (tailors, bakers, caterers, printers, laundries) get the production board up front. */
const BOARD_NICHES = new Set(["fashion", "food", "laundry"]);

export function usesProductionBoard(key: string | null | undefined): boolean {
  return Boolean(key && BOARD_NICHES.has(key));
}

/** Niches that deliver goods get cash on delivery and rider settlement up front. */
const DELIVERY_NICHES = new Set(["logistics", "retail", "food", "fashion"]);

export function usesDeliveries(key: string | null | undefined): boolean {
  return Boolean(key && DELIVERY_NICHES.has(key));
}
