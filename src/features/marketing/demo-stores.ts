import { getNiche, type NicheItemType } from "@/features/business-niche/niches";

/** Static, made-up sample stores for the homepage mockup and /demo pages. Not real businesses. */

export interface DemoItem {
  name: string;
  /** Short line under the name, e.g. "3 hours" or "Ready in 7 days". */
  detail: string;
  price: number;
  /** Shown after the price, e.g. "/ night". */
  unit?: string;
  /** Choices the customer picks, e.g. ["6 inch", "8 inch"]. */
  options?: string[];
}

export interface DemoInvoice {
  number: string;
  customer: string;
  item: string;
  total: number;
  paid: number;
}

export interface DemoStore {
  niche: string;
  name: string;
  initials: string;
  location: string;
  tagline: string;
  hours: string;
  /** Free times (bookings) or dates (stays) shown in the mockup. */
  times?: { label: string; slots: string[] };
  items: DemoItem[];
  invoice: DemoInvoice;
}

const SAMPLES: Record<string, Omit<DemoStore, "niche">> = {
  fashion: {
    name: "Adaeze Stitches",
    initials: "AS",
    location: "Surulere, Lagos",
    tagline: "Native wear for men and women. Bring your fabric or send a style photo.",
    hours: "Mon–Sat, 9:00–19:00",
    items: [
      { name: "Agbada sewing (with cap)", detail: "Ready in 7 days · 50% deposit", price: 45000 },
      { name: "Senator wear sewing", detail: "Ready in 5 days · 50% deposit", price: 30000 },
      { name: "Ankara gown sewing", detail: "Ready in 5 days · 50% deposit", price: 25000, options: ["S", "M", "L", "XL"] },
    ],
    invoice: { number: "SUO-4H7D", customer: "Chinedu O.", item: "Agbada sewing (with cap)", total: 45000, paid: 22500 },
  },
  auto_repair: {
    name: "Musa Auto Works",
    initials: "MA",
    location: "Wuse 2, Abuja",
    tagline: "Diagnostics, servicing and brakes. We send a quote before we start.",
    hours: "Mon–Sat, 8:00–18:00",
    times: { label: "Thu 14 Jan · free times", slots: ["08:00", "10:00", "13:00", "15:30"] },
    items: [
      { name: "Car diagnostics (computer scan)", detail: "About 1 hour", price: 15000 },
      { name: "Oil and filter change", detail: "About 1 hour · parts included", price: 28000 },
      { name: "Brake pads replacement (labour)", detail: "About 2 hours", price: 12000 },
    ],
    invoice: { number: "SUO-9KM2", customer: "Ibrahim B.", item: "Diagnostics + oil change", total: 43000, paid: 43000 },
  },
  stays: {
    name: "Palmview Shortlets",
    initials: "PS",
    location: "Lekki Phase 1, Lagos",
    tagline: "Serviced apartments with 24/7 power and Wi-Fi.",
    hours: "Check-in from 14:00",
    times: { label: "Fri 15 – Sun 17 Jan", slots: ["2 nights", "2 guests"] },
    items: [
      { name: "1-bedroom apartment", detail: "Sleeps 2 · caution fee ₦20,000", price: 65000, unit: "/ night" },
      { name: "2-bedroom apartment", detail: "Sleeps 4 · caution fee ₦30,000", price: 95000, unit: "/ night" },
    ],
    invoice: { number: "SUO-2PX8", customer: "Funmi A.", item: "1-bedroom · 2 nights", total: 130000, paid: 130000 },
  },
  food: {
    name: "Tolu's Cake Corner",
    initials: "TC",
    location: "Ikeja, Lagos",
    tagline: "Birthday cakes, cupcakes and small chops. Order 3 days ahead.",
    hours: "Mon–Sat, 8:00–20:00",
    items: [
      { name: "Birthday cake", detail: "Pick size and flavour · 60% deposit", price: 25000, options: ["6 inch", "8 inch", "10 inch", "Vanilla", "Chocolate", "Red velvet"] },
      { name: "Cupcakes (box of 12)", detail: "Ready in 2 days", price: 15000 },
      { name: "Small chops tray (50 pieces)", detail: "Puff-puff, samosa, spring roll", price: 30000 },
    ],
    invoice: { number: "SUO-7CK4", customer: "Ngozi E.", item: "8 inch red velvet cake", total: 32000, paid: 19200 },
  },
  beauty: {
    name: "Ada's Beauty Studio",
    initials: "AB",
    location: "Yaba, Lagos",
    tagline: "Braids, nails and wash-and-set. Book a free time.",
    hours: "Tue–Sun, 9:00–18:00",
    times: { label: "Sat 16 Jan · free times", slots: ["09:00", "10:30", "12:00", "14:30"] },
    items: [
      { name: "Knotless braids", detail: "3 hours", price: 25000 },
      { name: "Gel nails (hands)", detail: "1 hour", price: 8000 },
      { name: "Wash and set", detail: "45 min", price: 6000 },
    ],
    invoice: { number: "SUO-7K2Q", customer: "Blessing I.", item: "Knotless braids", total: 25000, paid: 10000 },
  },
  hotel: {
    name: "Garden City Suites",
    initials: "GC",
    location: "GRA, Port Harcourt",
    tagline: "Clean rooms, breakfast included, airport pickup on request.",
    hours: "Front desk open 24 hours",
    times: { label: "Mon 18 – Thu 21 Jan", slots: ["3 nights", "1 guest"] },
    items: [
      { name: "Standard room", detail: "Queen bed · breakfast for 1", price: 35000, unit: "/ night" },
      { name: "Deluxe room", detail: "King bed · breakfast for 2", price: 55000, unit: "/ night" },
    ],
    invoice: { number: "SUO-5RM1", customer: "Emeka N.", item: "Deluxe room · 3 nights", total: 165000, paid: 165000 },
  },
};

const GENERIC: Record<NicheItemType, Pick<DemoStore, "items" | "invoice" | "hours" | "times">> = {
  physical: {
    hours: "Mon–Sat, 9:00–18:00",
    items: [
      { name: "Best seller", detail: "Ready today", price: 12000 },
      { name: "Bundle of 3", detail: "Save ₦3,000", price: 33000 },
      { name: "Gift pack", detail: "Wrapped, with a card", price: 18000 },
    ],
    invoice: { number: "SUO-3BN6", customer: "Kemi A.", item: "Bundle of 3", total: 33000, paid: 33000 },
  },
  service: {
    hours: "Mon–Sat, 8:00–18:00",
    times: { label: "Wed 13 Jan · free times", slots: ["09:00", "11:00", "13:30", "16:00"] },
    items: [
      { name: "Standard service", detail: "About 1 hour", price: 15000 },
      { name: "Home visit", detail: "Within the city", price: 20000 },
      { name: "Express service", detail: "Same day", price: 25000 },
    ],
    invoice: { number: "SUO-6SV3", customer: "Tunde F.", item: "Home visit", total: 20000, paid: 10000 },
  },
  stay: {
    hours: "Check-in from 14:00",
    times: { label: "Fri 15 – Sun 17 Jan", slots: ["2 nights", "2 guests"] },
    items: [
      { name: "Standard room", detail: "Sleeps 2", price: 30000, unit: "/ night" },
      { name: "Family room", detail: "Sleeps 4", price: 50000, unit: "/ night" },
    ],
    invoice: { number: "SUO-8ST5", customer: "Halima S.", item: "Standard room · 2 nights", total: 60000, paid: 60000 },
  },
};

const GENERIC_NAMES: Record<string, [string, string, string]> = {
  photo_events: ["Snapshot Studios", "SS", "Ibadan, Oyo"],
  events: ["Owambe Live Events", "OL", "Victoria Island, Lagos"],
  home_services: ["FixRight Home Services", "FR", "Gwarinpa, Abuja"],
  laundry: ["Fresh Fold Laundry", "FF", "Ajah, Lagos"],
  logistics: ["Swift Riders", "SR", "Ikeja, Lagos"],
  retail: ["Zainab's Closet", "ZC", "Kano"],
  device_repair: ["Gadget Clinic", "GC", "Computer Village, Ikeja"],
  shoes_leather: ["Sabo Leather Works", "SL", "Aba, Abia"],
};

/** Sample store for any known niche, or null for unknown keys. */
export function demoStore(key: string): DemoStore | null {
  const niche = getNiche(key);
  if (!niche) return null;
  const sample = SAMPLES[key];
  if (sample) return { niche: key, ...sample };
  const [name, initials, location] = GENERIC_NAMES[key] ?? ["Your Business", "YB", "Lagos"];
  return {
    niche: key,
    name,
    initials,
    location,
    tagline: niche.description,
    ...GENERIC[niche.defaultItemType],
  };
}

/** Niches shown as tabs in the homepage mockup, with short tab labels. */
export const HERO_NICHES: readonly { key: string; tab: string }[] = [
  { key: "fashion", tab: "Tailor" },
  { key: "auto_repair", tab: "Mechanic" },
  { key: "stays", tab: "Shortlet" },
  { key: "food", tab: "Baker" },
  { key: "beauty", tab: "Salon" },
  { key: "hotel", tab: "Hotel" },
];

export function naira(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}
