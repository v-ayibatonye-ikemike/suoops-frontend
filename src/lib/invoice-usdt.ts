export function parseUsdtCents(text: string): number {
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return NaN;
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole + fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents * 10_000) ? cents : NaN;
}

export function usdtDecimal(cents: number): string {
  return Number.isSafeInteger(cents * 10_000) && Number.isInteger(cents)
    ? (cents / 100).toFixed(2)
    : "—";
}

export function formatUsdt(cents: number): string {
  return `${usdtDecimal(cents)} USDT`;
}
