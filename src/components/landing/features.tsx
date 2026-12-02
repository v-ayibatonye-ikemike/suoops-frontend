import Link from "next/link";
import { Package, Receipt, ShoppingBag } from "lucide-react";

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">
          Less admin. More time for your business.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { Icon: ShoppingBag, title: "Sell beyond your DMs", description: "Share your own shop link so customers can browse, order and pay online." },
            { Icon: Receipt, title: "Know who has paid", description: "Send professional invoices from WhatsApp or your dashboard. Keep paid and unpaid records together." },
            { Icon: Package, title: "Stay on top of the business", description: "Track stock and expenses, see your reports, and use AI suggestions to spot what needs attention." },
          ].map(({ Icon, title, description }) => (
            <div key={title} className="rounded-xl bg-white p-6">
              <Icon className="h-7 w-7 text-brand-teal" aria-hidden />
              <h3 className="mt-4 text-xl font-bold text-brand-evergreen">{title}</h3>
              <p className="mt-3 text-brand-charcoal/80">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">Your next steps are simple</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {[
            { title: "Create your account", description: "Add your business and bank details, then verify the code we send you." },
            { title: "Set up your business", description: "Create an invoice or add products to your online shop." },
            { title: "Start selling", description: "Share with customers and track orders, payments and stock." },
          ].map(({ title, description }, index) => (
            <li key={title}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-evergreen font-bold text-white">{index + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-brand-evergreen">{title}</h3>
              <p className="mt-2 text-sm text-brand-charcoal/80">{description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen">A few things to know</h2>
        <div className="mt-8 divide-y divide-brand-teal/15">
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">What do I need to register?</summary>
            <p className="mt-2 text-brand-charcoal/80">Your name, business name, email, WhatsApp number and bank details. Verification codes usually arrive by email; the screen tells you where to look.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Can I use SuoOps without an online shop?</summary>
            <p className="mt-2 text-brand-charcoal/80">Yes. Create invoices for products or services, track payments and expenses, and manage your records without setting up a storefront.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">How do delivery and buyer protection work?</summary>
            <p className="mt-2 text-brand-charcoal/80">Eligible storefront payments are held through delivery or the applicable protection window. Issues receive evidence-based review; refunds are not automatic. Courier prices and availability vary. Read the <Link href="/terms" className="font-semibold text-brand-teal underline">protection terms</Link>.</p>
          </details>
          <details id="ai-commerce" className="scroll-mt-20 py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">What can the AI assistant do?</summary>
            <p className="mt-2 text-brand-charcoal/80">It uses your business records to suggest follow-ups and highlight stock or cash issues. You stay in control: suggestions do not automatically send reminders, change stock or move money.</p>
          </details>
          <p className="pt-6 text-sm text-brand-charcoal/80">
            Here to shop? <Link href="/stores" className="font-semibold text-brand-teal underline">Browse shops on SuoOps.</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
