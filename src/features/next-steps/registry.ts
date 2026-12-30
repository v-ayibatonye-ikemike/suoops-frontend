import {
  BarChart3,
  BedDouble,
  Bike,
  Building2,
  CalendarClock,
  CalendarDays,
  Camera,
  ClipboardList,
  ConciergeBell,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  Gift,
  HandCoins,
  ImageIcon,
  Landmark,
  Link2,
  ListChecks,
  MessageCircle,
  Package,
  Repeat,
  Receipt,
  Scale,
  Tags,
  ShieldCheck,
  Store,
  Ticket,
  Truck,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getNiche, isRepeatFriendly, type MenuTool } from "@/features/business-niche/niches";

/** Mirrors `FeatureUsageOut` from `GET /users/me/feature-usage`. */
export interface FeatureUsage {
  invoices_count: number;
  paid_invoices_count: number;
  unpaid_invoices_count: number;
  overdue_invoices_count: number;
  has_quick_sale: boolean;
  has_whatsapp_invoice: boolean;
  expenses_count: number;
  has_order_costs: boolean;
  products_count: number;
  products_with_photo_count: number;
  has_bookable_services: boolean;
  has_store: boolean;
  storefront_orders_count: number;
  has_logged_order: boolean;
  has_rider_link: boolean;
  has_group_order: boolean;
  has_ticket_event: boolean;
  has_part_payment: boolean;
  has_bank_match: boolean;
  has_reviews: boolean;
  has_sent_reminder: boolean;
  online_payments_enabled: boolean;
  has_logo: boolean;
  whatsapp_connected: boolean;
  bank_details_set: boolean;
  tax_profile_set: boolean;
  team_members_count: number;
  /** Stays (shortlets/hotels). Optional so older API responses still type-check. */
  has_stays?: boolean;
  has_calendar_sync?: boolean;
  /** Item options and repeat orders. Optional for older API responses. */
  has_item_options?: boolean;
  has_repeat_items?: boolean;
  has_repeat_orders?: boolean;
  has_rooms?: boolean;
  has_guest_register?: boolean;
  has_stay_settings?: boolean;
  /** Appointment reminders: a cancellation policy is saved / a service has a rebook interval. */
  has_booking_policy?: boolean;
  has_rebook_nudges?: boolean;
  /** Production board, cash on delivery and dispatch merchants. Optional for older API responses. */
  has_board_card?: boolean;
  has_cod?: boolean;
  has_dispatch_merchant?: boolean;
  business_niche?: string | null;
  business_niche_set?: boolean;
  /** Job cards and quotes (repair shops, laundries, home services). */
  has_job_cards?: boolean;
  has_quotes?: boolean;
  has_approved_quote?: boolean;
  /** The owner's own menu choices for optional tools; tools left out follow the niche. */
  menu_tools?: Partial<Record<MenuTool, boolean>> | null;
}

/** Completed actions that can hand off to a next feature. Each is fired from a real success handler. */
export type NextStepTrigger =
  | "invoice_created"
  | "payment_recorded"
  | "quick_sale_done"
  | "expense_added"
  | "store_published"
  | "store_link_copied"
  | "product_added"
  | "storefront_order_accepted"
  | "order_completed"
  | "rider_link_created"
  | "group_order_created"
  | "ticket_event_created"
  | "transfers_matched"
  | "tax_report_downloaded"
  | "tax_profile_saved"
  | "bank_details_saved"
  | "logo_uploaded"
  | "stay_booking_logged"
  | "job_card_created"
  | "job_ready"
  | "quote_sent"
  | "quote_approved"
  | "quote_invoiced"
  | "business_niche_saved";

export interface TriggerContext {
  invoiceId?: string;
  productId?: number;
  groupOrderId?: number;
  fulfilmentType?: string;
  jobId?: number;
  quoteId?: number;
  /** Business niche key just saved; its own next steps are tried first. */
  niche?: string;
  /** The item just saved already has choices (size, flavour...). */
  hasOptions?: boolean;
}

export interface Suggestion {
  id: string;
  icon: LucideIcon;
  title: string;
  why: string;
  /** Omitted when the suggestion is advice only (no screen to open). */
  ctaLabel?: string;
  href?: string | ((ctx: TriggerContext) => string);
  /** External links (WhatsApp) open in a new tab. */
  external?: boolean;
  /** Opens the shared WhatsApp launcher (verify number first, then chat with SuoOps). */
  action?: "whatsapp";
  /** Hidden from team members who are not the business owner/admin. */
  ownerOnly?: boolean;
  /** Points to an optional tool; only suggested while that tool is in the business's menu. */
  tool?: MenuTool;
  isRelevant: (usage: FeatureUsage, ctx: TriggerContext) => boolean;
}

// Same SuoOps WhatsApp number as SUOOPS_BOT_NUMBER in whatsapp-quick-create.
const BOT = "https://wa.me/2348106865807";
const always = () => true;

const list: Suggestion[] = [
  {
    id: "whatsapp-invoicing",
    icon: MessageCircle,
    title: "Create invoices on WhatsApp",
    why: "Text \"Invoice John 50k for design\" to SuoOps and the invoice is ready in seconds, even away from your laptop.",
    ctaLabel: "Open WhatsApp",
    action: "whatsapp",
    isRelevant: (u) => !u.has_whatsapp_invoice,
  },
  {
    id: "record-expenses",
    icon: Wallet,
    title: "Revenue is not profit",
    why: "Record transport, data, stock and other costs to see what you truly earned and keep tax reports accurate.",
    ctaLabel: "Add an expense",
    href: "/dashboard/expenses",
    isRelevant: (u) => u.expenses_count === 0,
  },
  {
    id: "open-store",
    icon: Store,
    title: "Take orders with your own store link",
    why: "Add products or services, publish your shop, and share one link anywhere you sell. Customers order without long chats.",
    ctaLabel: "Set up my store",
    href: "/dashboard/storefront",
    ownerOnly: true,
    isRelevant: (u) => !u.has_store,
  },
  {
    id: "online-payments",
    icon: CreditCard,
    title: "Get paid online",
    why: "Customers pay by card or bank transfer and the payment confirms itself, so you stop checking alerts. Preview: availability may vary by account.",
    ctaLabel: "See if I can turn it on",
    href: "/dashboard/settings#online-payments",
    ownerOnly: true,
    isRelevant: (u) => !u.online_payments_enabled,
  },
  {
    id: "add-logo",
    icon: ImageIcon,
    title: "Add your business logo",
    why: "Your logo appears on your invoices and store, so customers recognise and trust your business.",
    ctaLabel: "Upload logo",
    href: "/dashboard/settings#logo",
    ownerOnly: true,
    isRelevant: (u) => !u.has_logo,
  },
  {
    id: "track-stock",
    icon: Package,
    title: "Know what is in stock",
    why: "Save your products and services once, reuse them on invoices, and get low-stock warnings before you run out.",
    ctaLabel: "Add a product",
    href: "/dashboard/inventory?create=1",
    isRelevant: (u) => u.products_count === 0,
  },
  {
    id: "follow-up-unpaid",
    icon: HandCoins,
    title: "Follow up overdue invoices",
    why: "SuoOps drafts polite payment reminders for overdue invoices. You edit and approve each one before it is sent.",
    ctaLabel: "Review reminders",
    href: "/dashboard/collections",
    isRelevant: (u) => u.overdue_invoices_count > 0 && !u.has_sent_reminder,
  },
  {
    id: "match-bank-alerts",
    icon: FileCheck2,
    title: "Match bank alerts to invoices",
    why: "Paste your bank alerts and SuoOps shows which unpaid invoice each transfer pays. No more scrolling to check who paid.",
    ctaLabel: "Paste bank alerts",
    href: "/dashboard/invoices/match",
    isRelevant: (u) => u.unpaid_invoices_count >= 2 && !u.has_bank_match,
  },
  {
    id: "order-profit",
    icon: Receipt,
    title: "See what this job really made",
    why: "Add what you spent on it, like materials or delivery, and SuoOps shows your profit on that sale.",
    ctaLabel: "Add a cost",
    href: (ctx) => {
      if (!ctx.invoiceId) return "/dashboard/expenses";
      const id = encodeURIComponent(ctx.invoiceId);
      return `/dashboard/invoices/${id}#profit-${id}`;
    },
    isRelevant: (u) => !u.has_order_costs,
  },
  {
    id: "see-profit",
    icon: BarChart3,
    title: "See your real profit",
    why: "Your sales and your costs side by side, so you know if the business is truly making money.",
    ctaLabel: "Open Insights",
    href: "/dashboard/analytics",
    isRelevant: (u) => u.invoices_count > 0 && u.expenses_count > 0,
  },
  {
    id: "tax-profile",
    icon: Scale,
    title: "Get a tax estimate from your records",
    why: "Check your business type and VAT status so SuoOps can estimate your tax from your sales and costs. This does not file anything.",
    ctaLabel: "Review tax profile",
    href: "/dashboard/tax/profile",
    isRelevant: (u) => !u.tax_profile_set,
  },
  {
    id: "add-product-photos",
    icon: Camera,
    title: "Add photos so items show in your store",
    why: "Each store item needs a price, description and photo before customers can see it.",
    ctaLabel: "Add photos",
    href: "/dashboard/inventory",
    isRelevant: (u) => u.has_store && u.products_count > 0 && u.products_with_photo_count === 0,
  },
  {
    id: "bookable-service",
    icon: CalendarClock,
    title: "Let customers book a time",
    why: "Add a service like hair, repairs or lessons, and customers book a free slot within your opening hours.",
    ctaLabel: "Add a service",
    href: "/dashboard/inventory?create=1&assistant=product&type=service",
    isRelevant: (u) => !u.has_bookable_services,
  },
  {
    id: "booking-reminders",
    icon: CalendarClock,
    title: "Cut no-shows on bookings",
    why: "Customers get a reminder the evening before and 2 hours before, and tap to confirm, change or cancel. Add your cancellation policy so deposit terms are clear upfront.",
    ctaLabel: "Set booking terms",
    href: "/dashboard/storefront#storefront-details",
    ownerOnly: true,
    isRelevant: (u) => u.has_bookable_services && !u.has_booking_policy,
  },
  {
    id: "rebook-nudges",
    icon: Repeat,
    title: "Remind customers to book again",
    why: "Set \"remind to book again\" on a service, like a retouch after 4 weeks, and SuoOps sends them a friendly message with your booking link.",
    ctaLabel: "Edit my services",
    href: "/dashboard/inventory",
    isRelevant: (u) => u.has_bookable_services && !u.has_rebook_nudges,
  },
  {
    id: "log-chat-orders",
    icon: ListChecks,
    title: "Keep DM and call orders in one list",
    why: "Log orders that came by WhatsApp, Instagram or phone so nothing is forgotten and each one can become an invoice.",
    ctaLabel: "Log an order",
    href: "/dashboard/storefront/orders",
    isRelevant: (u) => !u.has_logged_order,
  },
  {
    id: "group-orders",
    icon: UsersRound,
    title: "Run a group order",
    why: "For asoebi, souvenirs or uniforms: share one link, each person picks their option and pays their own invoice, and you see who has paid.",
    ctaLabel: "Start a group order",
    href: "/dashboard/storefront/groups",
    isRelevant: (u) => !u.has_group_order,
  },
  {
    id: "update-order-progress",
    icon: Truck,
    title: "Keep your buyer updated",
    why: "Move the order along as you prepare and send it, so the buyer can follow it and stops asking \"where is my order?\".",
    ctaLabel: "Update order",
    href: "/dashboard/storefront/orders#active-orders-title",
    isRelevant: always,
  },
  {
    id: "rider-link",
    icon: Bike,
    title: "Send your rider a delivery link",
    why: "Your rider opens a private link and shares their location, so you can see where the delivery is without calling.",
    ctaLabel: "Create rider link",
    href: "/dashboard/storefront/orders#active-orders-title",
    isRelevant: (u) => !u.has_rider_link,
  },
  {
    id: "production-board",
    icon: ListChecks,
    title: "See every job by its due date",
    why: "The production board groups your orders into overdue, today, tomorrow and this week, flags jobs at risk, and sends you a 7am list of what is due.",
    ctaLabel: "Open the board",
    href: "/dashboard/board",
    tool: "board",
    isRelevant: (u) => !u.has_board_card && u.storefront_orders_count >= 1,
  },
  {
    id: "cash-on-delivery",
    icon: HandCoins,
    title: "Track cash on delivery",
    why: "Mark a delivery as pay-on-delivery. Your rider confirms what they collected, and you see who still has cash to hand over each day.",
    ctaLabel: "Set up cash on delivery",
    href: "/dashboard/deliveries",
    ownerOnly: true,
    tool: "deliveries",
    isRelevant: (u) => !u.has_cod,
  },
  {
    id: "merchant-statements",
    icon: Truck,
    title: "Send merchants a clear statement",
    why: "Deliver for other sellers? Add their deliveries in bulk and share a statement of cash collected, your fees and what you owe them.",
    ctaLabel: "Add a merchant",
    href: "/dashboard/deliveries/merchants",
    ownerOnly: true,
    tool: "deliveries",
    isRelevant: (u) => !u.has_dispatch_merchant,
  },
  {
    id: "invite-customers-back",
    icon: Repeat,
    title: "Bring your best customers back",
    why: "See who buys from you most and send them your store link on WhatsApp in one tap.",
    ctaLabel: "See top customers",
    href: "/dashboard/storefront/orders#top-customers-title",
    isRelevant: (u) => u.storefront_orders_count >= 2,
  },
  {
    id: "share-group-link",
    icon: UsersRound,
    title: "Share your group order link",
    why: "People can only pick their option and pay once they have the link. Post it in the group chat.",
    ctaLabel: "Get the link",
    href: (ctx) => (ctx.groupOrderId ? `/dashboard/storefront/groups/${ctx.groupOrderId}` : "/dashboard/storefront/groups"),
    isRelevant: (_u, ctx) => Boolean(ctx.groupOrderId),
  },
  {
    id: "ticket-check-in",
    icon: Ticket,
    title: "Check guests in at the door",
    why: "On the day, open the check-in page to confirm each ticket once, so no ticket is used twice.",
    ctaLabel: "Open check-in",
    href: (ctx) => (ctx.productId ? `/dashboard/storefront/tickets/${ctx.productId}` : "/dashboard/storefront/tickets"),
    isRelevant: (_u, ctx) => Boolean(ctx.productId),
  },
  {
    id: "add-stay-unit",
    icon: BedDouble,
    title: "List your apartment or rooms",
    why: "Add each apartment or room type with a nightly price. Guests pick dates on your store and only free nights can be booked.",
    ctaLabel: "Add a stay",
    href: "/dashboard/inventory?create=1&assistant=product&type=stay",
    tool: "stays",
    isRelevant: (u) => !u.has_stays,
  },
  {
    id: "add-item-options",
    icon: ListChecks,
    title: "Let buyers choose size, flavour or colour",
    why: "Add choices with extra prices and questions like the message on a cake. Buyers pick at checkout and the price adds up by itself.",
    ctaLabel: "Add choices to an item",
    href: "/dashboard/inventory",
    isRelevant: (u) => !u.has_item_options,
  },
  {
    id: "offer-repeat-orders",
    icon: Repeat,
    title: "Turn regulars into repeat orders",
    why: "Let customers order again every day, week, 2 weeks or month. Each repeat creates the order and sends them its invoice, so you don't have to chase them.",
    ctaLabel: "Set up repeat orders",
    href: "/dashboard/storefront/repeats",
    isRelevant: (u) => !u.has_repeat_orders,
  },
  {
    id: "stays-calendar",
    icon: CalendarDays,
    title: "See who is checking in",
    why: "Your stays calendar shows booked and free nights, today's arrivals and departures, and lets you block nights you are not taking guests.",
    ctaLabel: "Open stays calendar",
    href: "/dashboard/stays",
    isRelevant: (u) => Boolean(u.has_stays),
  },
  {
    id: "stays-calendar-sync",
    icon: Link2,
    title: "Stop double bookings with Airbnb or Booking.com",
    why: "Copy your SuoOps calendar link into Airbnb or Booking.com, and paste theirs into SuoOps, so nights booked anywhere are blocked everywhere.",
    ctaLabel: "Connect calendars",
    href: "/dashboard/stays#calendar-sync",
    ownerOnly: true,
    isRelevant: (u) => Boolean(u.has_stays) && !u.has_calendar_sync,
  },
  {
    id: "stay-price-rules",
    icon: Tags,
    title: "Set festive prices and long-stay discounts",
    why: "Charge more for December or Detty December dates, give 7+ night guests a discount, and ask for a deposit with the balance due before arrival.",
    ctaLabel: "Set prices",
    href: "/dashboard/stays/units",
    ownerOnly: true,
    isRelevant: (u) => Boolean(u.has_stays) && !u.has_stay_settings,
  },
  {
    id: "hotel-rooms",
    icon: BedDouble,
    title: "Number your rooms",
    why: "Add room numbers like 101 and 102. Housekeeping taps a room to mark it clean, and you never put two guests in one room.",
    ctaLabel: "Set up rooms",
    href: "/dashboard/stays/units",
    ownerOnly: true,
    isRelevant: (u) => Boolean(u.has_stays) && !u.has_rooms,
  },
  {
    id: "hotel-front-desk",
    icon: ConciergeBell,
    title: "Run your front desk",
    why: "See today's arrivals, guests in house and departures. Check guests in and out, book walk-ins and extend stays in a few taps.",
    ctaLabel: "Open front desk",
    href: "/dashboard/stays/front-desk",
    isRelevant: (u) => Boolean(u.has_stays),
  },
  {
    id: "hotel-guest-register",
    icon: ClipboardList,
    title: "Keep a digital guest register",
    why: "Record each guest's name, ID and where they came from, privately. Only you and your admins can see it.",
    ctaLabel: "Open guest register",
    href: "/dashboard/stays/register",
    ownerOnly: true,
    isRelevant: (u) => Boolean(u.has_stays) && !u.has_guest_register,
  },
  {
    id: "job-cards",
    icon: ClipboardList,
    title: "Log every item customers leave with you",
    why: "Give each car, phone, pair of shoes or bag of clothes a tag number, photos and a promised date. Customers follow it on a private link.",
    ctaLabel: "New job card",
    href: "/dashboard/jobs/new",
    tool: "job_cards",
    isRelevant: (u) => !u.has_job_cards,
  },
  {
    id: "send-quote",
    icon: FileText,
    title: "Send a quote before you start",
    why: "List parts and labour. The customer approves on their phone, so there is no argument about the price later.",
    ctaLabel: "Create a quote",
    href: (ctx) => (ctx.jobId ? `/dashboard/quotes/new?job=${ctx.jobId}` : "/dashboard/quotes/new"),
    tool: "quotes",
    isRelevant: (u) => !u.has_quotes,
  },
  {
    id: "quote-to-invoice",
    icon: Receipt,
    title: "Turn the approved quote into an invoice now",
    why: "One tap copies every line into an invoice and sends it to the customer. You can't hand the item over until it is invoiced. The SuoOps fee applies to every invoice.",
    ctaLabel: "Open quotes",
    href: (ctx) => (ctx.quoteId ? `/dashboard/quotes/${ctx.quoteId}` : "/dashboard/quotes?status=approved"),
    isRelevant: (u, ctx) => Boolean(ctx.quoteId) || Boolean(u.has_approved_quote),
  },
  {
    id: "invoice-job",
    icon: Receipt,
    title: "Invoice the job before handover",
    why: "Every job is paid on a SuoOps invoice sent to the customer, even cash. Ready and Collected unlock once the job has an invoice.",
    ctaLabel: "Open job card",
    href: (ctx) => (ctx.jobId ? `/dashboard/jobs/${ctx.jobId}#invoice` : "/dashboard/jobs"),
    isRelevant: (_u, ctx) => Boolean(ctx.jobId),
  },
  {
    id: "job-status-link",
    icon: Link2,
    title: "Let customers check progress themselves",
    why: "Share the job's status link once. Customers see each stage and the promised date, and get a message when it is ready.",
    ctaLabel: "Open job card",
    href: (ctx) => (ctx.jobId ? `/dashboard/jobs/${ctx.jobId}` : "/dashboard/jobs"),
    isRelevant: (_u, ctx) => Boolean(ctx.jobId),
  },
  {
    id: "sell-tickets",
    icon: Ticket,
    title: "Sell tickets for your event",
    why: "Create a ticket item, share your store link, and check each guest in once at the door.",
    ctaLabel: "Create tickets",
    href: "/dashboard/storefront/tickets",
    isRelevant: (u) => !u.has_ticket_event,
  },
  {
    id: "records-export",
    icon: Download,
    title: "Keep a copy of all your records",
    why: "One ZIP file of your customers, invoices, payments and orders for your accountant or tax office.",
    ctaLabel: "Download records",
    href: "/dashboard/settings#privacy",
    ownerOnly: true,
    isRelevant: (u) => u.invoices_count > 0,
  },
  {
    id: "invite-team",
    icon: Users,
    title: "Give your team the right access",
    why: "Invite team members so they can help run the business without sharing your login.",
    ctaLabel: "Manage team",
    href: "/dashboard/settings#team",
    ownerOnly: true,
    isRelevant: (u) => u.team_members_count === 0,
  },
  {
    id: "expense-on-whatsapp",
    icon: MessageCircle,
    title: "Log spending in one WhatsApp message",
    why: "Text \"Expense ₦5,000 for transport\" to SuoOps and it appears in your expense records automatically.",
    ctaLabel: "Add on WhatsApp",
    href: `${BOT}?text=Expense%20%E2%82%A65000%20for%20transport`,
    external: true,
    isRelevant: always,
  },
  {
    id: "buyer-protection-delivery",
    icon: ShieldCheck,
    title: "Buyer protection and delivery are built in",
    why: "Storefront customers pay online and choose delivery. Track protected orders from Invoices.",
    ctaLabel: "View orders",
    href: "/dashboard/invoices",
    isRelevant: always,
  },
  {
    id: "branded-invoices",
    icon: FileCheck2,
    title: "Send branded, verifiable invoices",
    why: "Your invoices can include your logo, payment details, and a QR code customers can scan to verify them.",
    ctaLabel: "Open invoices",
    href: "/dashboard/invoices",
    isRelevant: always,
  },
  {
    id: "see-insights",
    icon: BarChart3,
    title: "See your business insights",
    why: "View revenue trends, invoice numbers and top customers on the Insights page.",
    ctaLabel: "Open Insights",
    href: "/dashboard/analytics",
    isRelevant: always,
  },
  {
    id: "tax-report",
    icon: Landmark,
    title: "Download Nigeria-focused tax reports",
    why: "See your tax position clearly and download reports without accounting jargon.",
    ctaLabel: "Open Tax",
    href: "/dashboard/tax#tax-report",
    isRelevant: always,
  },
  {
    id: "whatsapp-report",
    icon: BarChart3,
    title: "Get reports on WhatsApp",
    why: "Text \"report\" to SuoOps for a 30-day business snapshot. Text \"tax report\" for your tax summary.",
    ctaLabel: "Open WhatsApp",
    href: `${BOT}?text=report`,
    external: true,
    isRelevant: always,
  },
  {
    id: "whatsapp-currency",
    icon: Repeat,
    title: "Switch between Naira and USD",
    why: "Text \"usd\" or \"naira\" to SuoOps on WhatsApp to change your display currency across reports.",
    isRelevant: always,
  },
  {
    id: "business-profile",
    icon: Building2,
    title: "Complete your business profile",
    why: "Your business name appears on every invoice and receipt, so customers know who they are paying.",
    ctaLabel: "Add business details",
    href: "/dashboard/settings#business-profile",
    ownerOnly: true,
    isRelevant: always,
  },
  {
    id: "refer-a-business",
    icon: Gift,
    title: "Refer a business, you both get ₦250",
    why: "Share your SuoOps link with another business owner. When they get their first paid invoice, you each get ₦250 credit for invoice fees.",
    ctaLabel: "Get my link",
    href: "/dashboard/refer",
    ownerOnly: true,
    isRelevant: (u) => u.paid_invoices_count >= 1,
  },
  {
    id: "bank-details",
    icon: Landmark,
    title: "Add your bank details",
    why: "Your transfer details appear on every invoice, so customers know exactly where to pay.",
    ctaLabel: "Add bank details",
    href: "/dashboard/settings#bank",
    ownerOnly: true,
    isRelevant: (u) => !u.bank_details_set,
  },
];

export const SUGGESTIONS: Record<string, Suggestion> = Object.fromEntries(list.map((s) => [s.id, s]));

export type TriggerEntry = string | { id: string; when: (usage: FeatureUsage, ctx: TriggerContext) => boolean };

/** Ordered hand-offs after each completed action; the first available one is shown. */
export const TRIGGER_SUGGESTIONS: Record<NextStepTrigger, TriggerEntry[]> = {
  invoice_created: [
    "open-store",
    "whatsapp-invoicing",
    "add-logo",
    "follow-up-unpaid",
    "track-stock",
    { id: "invite-team", when: (u) => u.invoices_count >= 5 },
  ],
  payment_recorded: ["order-profit", "match-bank-alerts", "see-profit", "refer-a-business"],
  quick_sale_done: ["track-stock", "record-expenses"],
  expense_added: ["see-profit", "tax-profile", "tax-report"],
  store_published: ["add-product-photos", "bookable-service", "online-payments"],
  store_link_copied: ["log-chat-orders", "group-orders"],
  product_added: [
    { id: "stays-calendar-sync", when: (_u, ctx) => ctx.fulfilmentType === "stay" },
    { id: "stays-calendar", when: (_u, ctx) => ctx.fulfilmentType === "stay" },
    { id: "booking-reminders", when: (_u, ctx) => ctx.fulfilmentType === "service" },
    { id: "rebook-nudges", when: (_u, ctx) => ctx.fulfilmentType === "service" },
    "open-store",
    { id: "group-orders", when: (_u, ctx) => ctx.fulfilmentType === "physical" },
    {
      id: "add-item-options",
      when: (u, ctx) =>
        ctx.fulfilmentType !== "stay" && !ctx.hasOptions && Boolean(getNiche(u.business_niche)?.optionTemplates?.length),
    },
  ],
  storefront_order_accepted: [
    "update-order-progress",
    "production-board",
    "rider-link",
    { id: "offer-repeat-orders", when: (u) => isRepeatFriendly(u.business_niche) },
  ],
  order_completed: [
    "invite-customers-back",
    "rebook-nudges",
    "order-profit",
    { id: "offer-repeat-orders", when: (u) => isRepeatFriendly(u.business_niche) },
  ],
  rider_link_created: ["cash-on-delivery", "order-profit"],
  group_order_created: ["share-group-link"],
  ticket_event_created: ["ticket-check-in"],
  transfers_matched: ["follow-up-unpaid", "online-payments"],
  tax_report_downloaded: ["tax-profile", "record-expenses", "records-export"],
  tax_profile_saved: ["tax-report"],
  bank_details_saved: ["online-payments", "add-logo"],
  logo_uploaded: ["open-store"],
  stay_booking_logged: ["stays-calendar-sync", "hotel-rooms", "online-payments"],
  job_card_created: ["send-quote", "invoice-job", "job-status-link", { id: "invite-team", when: (u) => u.team_members_count === 0 }],
  job_ready: ["quote-to-invoice", "online-payments"],
  quote_sent: ["job-status-link", "online-payments"],
  quote_approved: ["quote-to-invoice"],
  quote_invoiced: ["online-payments", "match-bank-alerts", "order-profit"],
  business_niche_saved: ["open-store", "track-stock"],
};

/** Dashboard "Next steps for your business" order (the top three available are shown). */
export const HOME_SUGGESTIONS: string[] = [
  "whatsapp-invoicing",
  "record-expenses",
  "open-store",
  "online-payments",
  "add-logo",
  "track-stock",
  "follow-up-unpaid",
  "match-bank-alerts",
  "add-product-photos",
  "bookable-service",
  "booking-reminders",
  "rebook-nudges",
  "invite-team",
  "expense-on-whatsapp",
  "buyer-protection-delivery",
  "branded-invoices",
  "see-insights",
  "refer-a-business",
  "tax-report",
  "whatsapp-report",
  "whatsapp-currency",
];

export function resolveHref(suggestion: Suggestion, ctx: TriggerContext = {}): string | undefined {
  return typeof suggestion.href === "function" ? suggestion.href(ctx) : suggestion.href;
}
