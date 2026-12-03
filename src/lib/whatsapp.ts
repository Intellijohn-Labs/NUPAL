/**
 * Digits for a wa.me link. WhatsApp needs the country code, so a 10-digit Indian number
 * (as typed in Settings, e.g. "9061770099" or "090617 70099") gets 91 in front. Other numbers must
 * be entered with their country code (e.g. 971 50 123 4567).
 */
export function waDigits(number: string | null | undefined): string {
  const d = (number ?? "").replace(/\D/g, "").replace(/^0+/, "");
  return /^[6-9]\d{9}$/.test(d) ? `91${d}` : d; // Indian mobile numbers start with 6–9
}
