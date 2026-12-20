interface RevenueFieldsProps {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  onCustomerNameChange: (value: string) => void;
  onCustomerPhoneChange: (value: string) => void;
  onCustomerEmailChange: (value: string) => void;
  /** Explains where the invoice goes when the contact is filled in by SuoOps instead. */
  contactNote?: string;
}

export function RevenueFields({
  customerName,
  customerPhone,
  customerEmail,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onCustomerEmailChange,
  contactNote,
}: RevenueFieldsProps) {
  const id = useId();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-name`} className="mb-1 block text-xs font-medium text-brand-textMuted">Customer name</label>
        <input
          id={`${id}-name`}
          value={customerName}
          onChange={(e) => onCustomerNameChange(e.target.value)}
          required
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
        />
      </div>
      {contactNote ? <p className="text-sm text-brand-textMuted sm:col-span-2">{contactNote}</p> : <>
      <div>
        <label htmlFor={`${id}-phone`} className="mb-1 block text-xs font-medium text-brand-textMuted">Customer phone</label>
        <input
          id={`${id}-phone`}
          type="tel"
          aria-describedby={`${id}-phone-note`}
          value={customerPhone}
          onChange={(e) => onCustomerPhoneChange(e.target.value)}
          placeholder="+2348012345678"
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
        />
        <p id={`${id}-phone-note`} className="mt-1 text-xs text-brand-textMuted">Optional. Use their WhatsApp number.</p>
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="mb-1 block text-xs font-medium text-brand-textMuted">Customer email</label>
        <input
          id={`${id}-email`}
          type="email"
          value={customerEmail}
          onChange={(e) => onCustomerEmailChange(e.target.value)}
          placeholder="customer@example.com"
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
        />
        <p className="mt-1 text-xs text-brand-textMuted">Optional. Leave both contacts blank to save only.</p>
      </div>
      </>}
    </div>
  );
}
import { useId } from "react";
