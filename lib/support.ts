/** Window event that opens the support chat widget (see components/support/SupportWidget.tsx). */
export const OPEN_SUPPORT_CHAT = "avealo:open-support-chat";

export function openSupportChat() {
  window.dispatchEvent(new Event(OPEN_SUPPORT_CHAT));
}

/**
 * The WhatsApp number from WHATSAPP_NUMBER, as the digits wa.me links need
 * ("+383 44 123 456" → "38344123456"), or null when it isn't set. Read on
 * the server at request time, so changing it on Railway needs no rebuild.
 */
export function whatsappNumber() {
  const digits = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}
