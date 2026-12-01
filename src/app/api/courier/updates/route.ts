import { db } from "@/lib/db";
import { saveTracking, type TrackEvent } from "@/lib/shiprocket";

/**
 * Shiprocket tracking webhook. Set it in Shiprocket → Settings → API → Webhooks:
 *   URL   https://<site>/api/courier/updates   (Shiprocket refuses URLs containing "shiprocket", "sr" or "kr")
 *   Token the value of SHIPROCKET_WEBHOOK_TOKEN (sent back to us as the x-api-key header)
 * Always answers 200, as Shiprocket requires.
 */
export async function POST(req: Request) {
  const secret = process.env.SHIPROCKET_WEBHOOK_TOKEN;
  if (!secret || req.headers.get("x-api-key") !== secret) return Response.json({ ok: false }, { status: 200 });

  const b = (await req.json().catch(() => ({}))) as {
    awb?: string | number;
    current_status?: string;
    shipment_status?: string;
    scans?: { date?: string; activity?: string; location?: string }[];
  };
  const awb = b.awb ? String(b.awb) : "";
  if (!awb) return Response.json({ ok: true });
  const order = await db.order.findUnique({ where: { awb } });
  if (!order) return Response.json({ ok: true });

  const events: TrackEvent[] | undefined = b.scans?.length
    ? b.scans.slice().reverse().slice(0, 30).map((s) => ({ date: s.date ?? "", activity: s.activity ?? "", location: s.location ?? "" }))
    : undefined;
  await saveTracking(order, b.current_status || b.shipment_status, events);
  return Response.json({ ok: true });
}
