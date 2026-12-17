import { FileText, Receipt, Wallet } from "lucide-react";

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">
          Less admin. More time for your business.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { Icon: FileText, title: "Look professional", description: "Give customers a clear invoice with your business name, logo and itemised prices." },
            { Icon: Receipt, title: "Know who has paid", description: "Send professional invoices from WhatsApp or your dashboard. Keep paid and unpaid records together." },
            { Icon: Wallet, title: "Stay on top of the business", description: "Track expenses and issue receipts so you can review each sale without searching through chats." },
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
            { title: "Create an invoice", description: "Enter the customer, items and amounts in naira." },
            { title: "Keep a record", description: "Share the invoice, record payment and issue a receipt." },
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
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Can I invoice as an individual?</summary>
            <p className="mt-2 text-brand-charcoal/80">Yes. You do not need a CAC number to create invoices or keep sales records.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">What if my customer already paid?</summary>
            <p className="mt-2 text-brand-charcoal/80">Use Quick Sale to record the payment and generate a receipt without asking the customer to pay again.</p>
          </details>
        </div>
      </div>
    </section>
  );
}
