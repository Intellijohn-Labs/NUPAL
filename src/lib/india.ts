/** States and union territories of India (names as India Post and couriers use them). */
export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

/** Matches India Post's state name to our list (it sometimes differs in case or uses "&"). */
export function matchState(name: string) {
  const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");
  const n = norm(name);
  if (n.startsWith("dadra") || n.startsWith("daman")) return "Dadra and Nagar Haveli and Daman and Diu";
  if (n === "nctofdelhi" || n === "newdelhi") return "Delhi";
  if (n === "pondicherry") return "Puducherry";
  if (n === "orissa") return "Odisha";
  return INDIAN_STATES.find((s) => norm(s) === n) ?? null;
}
