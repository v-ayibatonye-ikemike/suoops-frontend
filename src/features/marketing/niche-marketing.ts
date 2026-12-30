import { getNiche, isRepeatFriendly, usesDeliveries, usesJobCards, usesProductionBoard, usesStays, type Niche } from "@/features/business-niche/niches";

/** Marketing copy per niche for /for pages. Falls back to generic wording. */
const AUDIENCE: Record<string, { audience: string; focus: string }> = {
  beauty: { audience: "salons and barbers", focus: "bookings, deposits and reminders" },
  food: { audience: "bakers and food vendors", focus: "orders, deposits and invoices" },
  fashion: { audience: "tailors", focus: "orders, deposits and invoices" },
  photo_events: { audience: "photographers", focus: "bookings, deposits and invoices" },
  stays: { audience: "shortlets", focus: "bookings, caution fees and invoices" },
  hotel: { audience: "hotels and guest houses", focus: "bookings, front desk and invoices" },
  events: { audience: "event organisers", focus: "tickets, check-in and invoices" },
  home_services: { audience: "repairers and cleaners", focus: "bookings, quotes and invoices" },
  laundry: { audience: "laundries and dry cleaners", focus: "orders, tracking and invoices" },
  logistics: { audience: "delivery businesses", focus: "deliveries, rider links and invoices" },
  retail: { audience: "online sellers", focus: "orders, invoices and repeat customers" },
  auto_repair: { audience: "mechanics", focus: "job cards, quotes and invoices" },
  device_repair: { audience: "phone and gadget repairers", focus: "job cards, quotes and invoices" },
  shoes_leather: { audience: "shoemakers and leather workers", focus: "orders, quotes and invoices" },
  other: { audience: "small businesses", focus: "orders, bookings and invoices" },
};

export function nicheAudience(key: string): { audience: string; focus: string } {
  return AUDIENCE[key] ?? { audience: getNiche(key)?.label.toLowerCase() ?? "small businesses", focus: "orders, bookings and invoices" };
}

export function nicheLandingTitle(niche: Niche): string {
  const { audience, focus } = nicheAudience(niche.key);
  return `SuoOps for ${audience} in Nigeria — ${focus}`;
}

export function nicheLandingDescription(niche: Niche): string {
  return `${niche.points[0]} One store link for orders and bookings, branded invoices and records. Free to use, ₦50–₦200 per invoice.`;
}

export type FeatureGroup = "orders" | "paid" | "day" | "records";

export interface Feature {
  id: string;
  group: FeatureGroup;
  title: string;
  body: string;
}

export const FEATURE_GROUPS: { id: FeatureGroup; title: string }[] = [
  { id: "orders", title: "Get orders & bookings" },
  { id: "paid", title: "Get paid" },
  { id: "day", title: "Run your day" },
  { id: "records", title: "Keep your records" },
];

export const FEATURES: readonly Feature[] = [
  { id: "store-link", group: "orders", title: "One store link", body: "Put it in your bio and WhatsApp Status. Customers see your prices and order or book in one go." },
  { id: "bookings", group: "orders", title: "Bookings with free times", body: "Customers pick a free time, so no double bookings. Reminders go out before the appointment, and customers can confirm, change or cancel." },
  { id: "stays", group: "orders", title: "Stays calendar", body: "Guests pick check-in and check-out dates and see the full price. Booked nights close by themselves." },
  { id: "options", group: "orders", title: "Item options and repeat orders", body: "Size, flavour or colour with their own prices. Regulars can order again every day, week or month." },
  { id: "group-orders", group: "orders", title: "Group orders", body: "For asoebi, souvenirs or uniforms: share one link, each person picks their option and pays their own invoice." },
  { id: "tickets", group: "orders", title: "Event tickets", body: "Sell tickets from your store link. Each ticket gets its own code, and you check guests in at the door." },
  { id: "invoices", group: "paid", title: "Branded invoices", body: "Every order becomes a draft invoice with your logo and bank details. Check it, send it, get paid." },
  { id: "deposits", group: "paid", title: "Deposits and part payments", body: "Take a deposit to hold the order or date. Record part payments and see the balance at a glance." },
  { id: "bank-matching", group: "paid", title: "Match bank transfers", body: "Each invoice has a transfer reference. Paste a bank alert and SuoOps finds the invoice it pays." },
  { id: "checkout", group: "paid", title: "Online checkout", body: "Customers can pay online when they order from your store. They pay a 3% service fee, not you." },
  { id: "job-cards", group: "day", title: "Job cards and quotes", body: "Log each job or item left with you. Send a quote and start when the customer approves it on their phone." },
  { id: "board", group: "day", title: "Production board", body: "See every order by due date: overdue, today, tomorrow and this week." },
  { id: "deliveries", group: "day", title: "Deliveries and cash on delivery", body: "Send your rider a private link to share their location. See who still has cash to hand over." },
  { id: "front-desk", group: "day", title: "Front desk and room board", body: "Check guests in and out, including walk-ins, and see which rooms are dirty, being cleaned or ready." },
  { id: "team", group: "day", title: "Your team", body: "Give your staff their own access, with only what they need." },
  { id: "expenses", group: "records", title: "Expenses", body: "Record what you spend, with receipt photos, so you know what you really made." },
  { id: "tax", group: "records", title: "Tax reports", body: "Income and expense reports with a tax estimate, ready for your accountant." },
  { id: "receipts", group: "records", title: "Receipts and who owes you", body: "Receipts go out when customers pay. See who still owes you at any time." },
];

const BY_ID = new Map(FEATURES.map((f) => [f.id, f]));

/** Features worth showing a given niche, most relevant first. */
export function nicheFeatures(key: string): Feature[] {
  const niche = getNiche(key);
  const ids = ["store-link"];
  if (niche) {
    if (usesStays(key)) ids.push("stays");
    else if (niche.defaultItemType === "service") ids.push("bookings");
    if (niche.nextSteps.includes("hotel-front-desk")) ids.push("front-desk");
    if (usesJobCards(key)) ids.push("job-cards");
    if (usesProductionBoard(key)) ids.push("board");
    if (usesDeliveries(key)) ids.push("deliveries");
    if (niche.optionTemplates?.length || isRepeatFriendly(key)) ids.push("options");
    if (niche.nextSteps.includes("group-orders")) ids.push("group-orders");
    if (niche.nextSteps.includes("sell-tickets")) ids.push("tickets");
  }
  ids.push("invoices", "deposits", "bank-matching", "expenses", "tax");
  return ids.map((id) => BY_ID.get(id)!);
}
