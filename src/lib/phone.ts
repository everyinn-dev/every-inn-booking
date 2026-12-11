/**
 * Vietnamese phone input → the local 10-digit form the team reads and types ("0908736251").
 * Accepts what people paste: spaces, dots, dashes, brackets, "+84 908 736 251", "84908736251", "0084…",
 * and the common "+84 0908…" (stray trunk 0). Returns null unless it is a Vietnamese mobile number (03/05/07/08/09 + 8 digits).
 * Servers keep their own canonical form (E.164 in Core); this only cleans what the user typed.
 */
export function toVnLocalPhone(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("+") || d.startsWith("00")) d = d.replace(/^00/, "");
  if (d.startsWith("84") && d.length >= 11) d = d.slice(2);
  if (!d.startsWith("0")) d = `0${d}`;
  d = d.replace(/^0+/, "0");
  return /^0[35789]\d{8}$/.test(d) ? d : null;
}

/** "0908736251" → "0908 736 251" (display only). */
export function formatVnPhone(local: string | null | undefined): string {
  const d = toVnLocalPhone(local);
  return d ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : (local ?? "");
}
