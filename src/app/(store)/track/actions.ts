"use server";

import { db } from "@/lib/db";
import { refreshTracking, shiprocketEnabled, trackingUrl, type TrackEvent } from "@/lib/shiprocket";
import { customerCanCancel } from "@/lib/cancel-order";

type Entered = { entered: { number: string; phone: string } };
export type TrackResult =
  | ({ ok: false; error: string } & Entered)
  | ({
      ok: true;
      number: number;
      placed: string;
      status: string;
      courier: string | null;
      awb: string | null;
      trackUrl: string | null;
      courierStatus: string | null;
      events: TrackEvent[];
      items: string[];
      canCancel: boolean;
      paidOnline: boolean;
      refunded: boolean;
      total: number;
      phone: string;
    } & Entered)
  | null;

const STALE_MS = 30 * 60e3;

/** Guest order lookup: order number + the phone number used at checkout. */
export async function trackOrder(_prev: TrackResult, form: FormData): Promise<TrackResult> {
  const number = Number(String(form.get("number") ?? "").replace(/[^0-9]/g, ""));
  const phone = String(form.get("phone") ?? "").replace(/\D/g, "").slice(-10);
  const entered = { number: String(form.get("number") ?? "").slice(0, 12), phone: String(form.get("phone") ?? "").slice(0, 16) };
  if (!number || phone.length !== 10) return { ok: false, entered, error: "Enter your order number and the 10-digit phone number used at checkout." };

  let order = await db.order.findUnique({ where: { number }, include: { items: true } });
  if (!order || order.phone.replace(/\D/g, "").slice(-10) !== phone) return { ok: false, entered, error: "We couldn’t find an order with that number and phone. Please check both and try again." };

  if (order.awb && shiprocketEnabled() && order.status !== "DELIVERED" && (!order.trackedAt || Date.now() - order.trackedAt.getTime() > STALE_MS)) {
    try {
      const fresh = await refreshTracking(order);
      if (fresh) order = { ...order, ...fresh };
    } catch {
      // show what we have
    }
  }

  return {
    ok: true,
    entered,
    number: order.number,
    placed: order.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }),
    status: order.status,
    courier: order.courierName,
    awb: order.awb,
    trackUrl: order.awb ? trackingUrl(order.awb) : null,
    courierStatus: order.trackStatus,
    events: (Array.isArray(order.trackEvents) ? order.trackEvents : []) as TrackEvent[],
    items: order.items.map((i) => `${i.productName} · ${i.variantLabel} × ${i.qty}`),
    canCancel: customerCanCancel(order),
    paidOnline: order.paymentMethod === "ONLINE" && order.paymentStatus === "PAID",
    refunded: order.paymentStatus === "REFUNDED",
    total: order.total,
    phone,
  };
}
