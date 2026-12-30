export function whatsAppShareText(link: string, creditNaira: number): string {
  const credit = `₦${creditNaira.toLocaleString()}`;
  return (
    "Hi! I use SuoOps to send invoices and receipts for my business, and my customers pay faster. " +
    `Join with my link: ${link}\n\n` +
    `Once you get your first paid invoice, you and I will each get ${credit} credit for invoice fees. ` +
    "No subscription, you only pay a small fee when you send an invoice."
  );
}

export function whatsAppShareHref(link: string, creditNaira: number): string {
  return `https://wa.me/?text=${encodeURIComponent(whatsAppShareText(link, creditNaira))}`;
}
