/** Número solo dígitos para enlaces `https://wa.me/…` */
export function whatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function whatsAppChatUrl(rawPhone: string): string | null {
  const digits = whatsAppDigits(rawPhone);
  if (!digits) return null;
  return `https://wa.me/${digits}`;
}