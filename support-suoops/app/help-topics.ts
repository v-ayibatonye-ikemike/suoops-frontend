export const helpTopics = [
  {
    id: "getting-started", title: "Set up your business", label: "Getting started",
    description: "Account, business profile and your first invoice.",
    href: "/articles/getting-started",
    keywords: "new signup register onboarding bank details",
    steps: ["Sign in using the phone or email linked to your account.", "Add your business profile and bank details in Settings.", "Review your prepaid wallet in Billing, then create and review your first invoice."],
  },
  {
    id: "invoices", title: "Create, send or find an invoice", label: "Invoices",
    description: "Required details, timeouts, sharing and payment status.",
    href: "/articles/troubleshooting#invoices",
    keywords: "error invoice failed duplicate email sending delivery customer",
    steps: ["Check the customer details and line items before submitting.", "After a timeout, check the invoice list before trying again.", "Creation does not prove delivery. Check the invoice's available delivery information or share its link directly."],
  },
  {
    id: "charged", title: "Charged but not credited?", label: "Payments",
    description: "Do not pay again. Let us help check the settlement.",
    href: "/articles/troubleshooting#charged",
    keywords: "payment debited wallet top up missing balance paid twice transfer pending refund",
    steps: ["Do not pay again while the first payment is being checked.", "Refresh Billing once and check your transaction history. A bank debit alone is not verified settlement.", "Send support the payment reference, approximate time and amount. Never send card details, passwords, PINs or OTPs."],
  },
  {
    id: "billing", title: "Understand your prepaid wallet", label: "Wallet & fees",
    description: "No subscriptions. Transaction-based fees and wallet history.",
    href: "/articles/billing/plans",
    keywords: "pricing subscriptions credits insufficient funds topup billing plan fee",
    steps: ["Minimum sale: ₦100. Minimum SuoOps fee: ₦50.", "Manual invoices and Quick Sale start at 0.2% from your wallet at creation. Online invoices start at 1% on payment. Fees lock at creation and drop for new invoices after 15 paid this month (Lagos time). Storefront customers still pay 3%. See Billing for caps.", "All features are included; do not buy a retired subscription or invoice-credit plan."],
  },
  {
    id: "whatsapp", title: "Get WhatsApp working", label: "WhatsApp",
    description: "Linked numbers, commands and BOT- issue references.",
    href: "/articles/whatsapp/setup",
    keywords: "bot phone message text stuck not working",
    steps: ["Use the same phone number registered on your SuoOps account, with country code.", "Send HELP for supported commands.", "If a request failed, check the dashboard before resending. Keep any BOT- reference for support."],
  },
  {
    id: "account", title: "Sign in and manage access", label: "Account",
    description: "Login, OTPs, team permissions and account settings.",
    href: "/articles/account",
    keywords: "login otp password permission security locked authentication sign in",
    steps: ["Use your original sign-in method and the phone or email on your account.", "Wait for the code cooldown before requesting a fresh OTP. Never share a code.", "For restricted settings, ask your workspace admin. If you cannot sign in, use the public contact form."],
  },
];

export function searchHelp(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return helpTopics.filter((topic) => {
    const text = `${topic.title} ${topic.label} ${topic.description} ${topic.keywords} ${topic.steps.join(" ")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
