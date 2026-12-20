/** SuoOps WhatsApp Business number (digits only, for wa.me links). */
export const SUOOPS_WHATSAPP = "2348106865807";

/**
 * Opens a chat with SuoOps pre-filled with the order's tracking code. Sending it
 * links the chat to the order and opens WhatsApp's free 24-hour window for updates.
 */
export function orderUpdatesLink(trackingUrlOrToken: string, storeName: string) {
  const token = trackingUrlOrToken.split("/").filter(Boolean).pop() ?? trackingUrlOrToken;
  const text = `Hi SuoOps, please send me updates for my order from ${storeName}. TRK-${token}`;
  return `https://wa.me/${SUOOPS_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
