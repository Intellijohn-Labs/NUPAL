/**
 * Concerns offered on the Consult Our Doctor page (Page Direction, Dec 2026). One list for the
 * "Tell us your concern" chips and the optional concern choice in the booking form.
 * `name` is the matching concern in Admin → Concerns (used for links and for ?concern= from concern pages).
 */
export const CONSULT_CONCERNS = [
  { label: "Hair loss & alopecia", name: "Hair Care", slug: "hair-care" },
  { label: "Women’s Health", name: "Women’s Health", slug: "womens-health" },
  { label: "Heart Health", name: "Heart Health", slug: "heart-health" },
  { label: "Skin Care", name: "Skin Care", slug: "skin-care" },
  { label: "Joint & Pain", name: "Joint & Pain", slug: "joint-pain" },
  { label: "Digestive & Gut", name: "Digestive & Gut Health", slug: "digestive-gut-health" },
  { label: "Diabetes Care", name: "Diabetes Care", slug: "diabetes-care" },
] as const;

/** Booking form label for a concern name or label passed in the address (e.g. "Hair Care" → "Hair loss & alopecia"). */
export function consultConcernLabel(v: string): string {
  const k = v.trim().toLowerCase();
  return CONSULT_CONCERNS.find((c) => c.label.toLowerCase() === k || c.name.toLowerCase() === k)?.label ?? v.trim();
}

/** Event the page's concern chips send to the booking form. */
export const CONCERN_EVENT = "nupal:consult-concern";
