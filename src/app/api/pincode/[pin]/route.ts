import { matchState } from "@/lib/india";

/**
 * Pincode lookup for checkout autofill, through India Post's free API (api.postalpincode.in), which doesn't allow
 * browser calls. Cached for a day. Answers { ok:false } when India Post is slow or doesn't know the pincode.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ pin: string }> }) {
  const pin = (await params).pin;
  if (!/^[1-9]\d{5}$/.test(pin)) return Response.json({ ok: false }, { status: 400 });
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    const j = (await res.json()) as { Status?: string; PostOffice?: { Name: string; District: string; State: string; Block?: string }[] | null }[];
    const offices = j?.[0]?.Status === "Success" ? (j[0].PostOffice ?? []) : [];
    if (!offices.length) return Response.json({ ok: false });
    const district = offices[0].District;
    const state = matchState(offices[0].State) ?? offices[0].State;
    const places = [...new Set(offices.map((o) => o.Name))].slice(0, 30);
    return Response.json({ ok: true, district, state, places }, { headers: { "Cache-Control": "public, s-maxage=86400" } });
  } catch {
    return Response.json({ ok: false });
  }
}
