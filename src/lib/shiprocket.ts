import "server-only";
import type { Order, OrderItem, OrderStatus } from "@prisma/client";
import { db } from "./db";
import { notify } from "./notify";
import { sendOrderEmail } from "./order-emails";

/**
 * Shiprocket API (https://apidocs.shiprocket.in). Uses the API user from Shiprocket → Settings → API Users:
 * SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD. The login token lasts 10 days; we cache it in Setting for 9.
 */
const BASE = "https://apiv2.shiprocket.in/v1/external";
const TOKEN_DAYS = 9;

export function shiprocketEnabled() {
  return Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);
}

async function token(force = false): Promise<string> {
  if (!force) {
    const s = await db.setting.findUnique({ where: { id: "site" }, select: { srToken: true, srTokenAt: true } });
    if (s?.srToken && s.srTokenAt && Date.now() - s.srTokenAt.getTime() < TOKEN_DAYS * 864e5) return s.srToken;
  }
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.SHIPROCKET_EMAIL, password: process.env.SHIPROCKET_PASSWORD }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { token?: string; message?: string };
  if (!res.ok || !j.token) throw new Error(`Shiprocket login failed: ${j.message ?? res.status}`);
  await db.setting.upsert({ where: { id: "site" }, update: { srToken: j.token, srTokenAt: new Date() }, create: { id: "site", srToken: j.token, srTokenAt: new Date() } });
  return j.token;
}

/** Calls the Shiprocket API; logs in again once if the cached token was rejected. */
async function sr<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}, retry = true): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token(!retry)}` },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401 && retry) return sr<T>(path, init, false);
  const j = (await res.json().catch(() => ({}))) as T & { message?: string; errors?: unknown };
  if (!res.ok) throw new Error(errorText(j) || `Shiprocket error ${res.status}`);
  return j;
}

function errorText(j: { message?: string; errors?: unknown }) {
  const errs = j.errors && typeof j.errors === "object" ? Object.values(j.errors as Record<string, unknown>).flat().join(" ") : "";
  return [j.message, errs].filter(Boolean).join(" – ");
}

export type PickupLocation = { name: string; address: string; city: string; pincode: string };

export async function pickupLocations(): Promise<PickupLocation[]> {
  const j = await sr<{ data?: { shipping_address?: { pickup_location: string; address: string; city: string; pin_code: string | number }[] } }>("/settings/company/pickup");
  return (j.data?.shipping_address ?? []).map((p) => ({ name: p.pickup_location, address: p.address, city: p.city, pincode: String(p.pin_code) }));
}

export type Parcel = { pickup: string; weight: number; length: number; breadth: number; height: number };

/** Our order number as sent to Shiprocket (and back in webhooks). */
export const srOrderRef = (n: number) => `NUPAL-${n}`;

/**
 * Creates the order in Shiprocket, assigns a courier (Shiprocket's recommended one), schedules pickup and
 * makes the label. Each step is saved, so a failed step can be retried without creating a duplicate order.
 */
export async function shipOrder(order: Order & { items: OrderItem[] }, p: Parcel) {
  let { srOrderId, srShipmentId, awb } = order;

  if (!srShipmentId) {
    const [first, ...rest] = order.customerName.trim().split(/\s+/);
    const d = new Date(order.createdAt.getTime() + 330 * 60e3); // IST
    const j = await sr<{ order_id?: number; shipment_id?: number; status?: string }>("/orders/create/adhoc", {
      body: {
        order_id: srOrderRef(order.number),
        order_date: d.toISOString().slice(0, 16).replace("T", " "),
        pickup_location: p.pickup,
        billing_customer_name: first,
        billing_last_name: rest.join(" "),
        billing_address: order.address,
        billing_city: order.city,
        billing_pincode: order.pincode,
        billing_state: order.state,
        billing_country: "India",
        billing_email: order.email || undefined,
        billing_phone: order.phone,
        shipping_is_billing: true,
        order_items: order.items.map((i, n) => ({ name: `${i.productName} ${i.variantLabel}`.trim(), sku: i.variantId ?? `item-${n + 1}`, units: i.qty, selling_price: i.price })),
        payment_method: order.paymentMethod === "COD" ? "COD" : "Prepaid",
        shipping_charges: order.shipping,
        transaction_charges: order.codCharge,
        total_discount: 0,
        sub_total: order.subtotal,
        length: p.length,
        breadth: p.breadth,
        height: p.height,
        weight: p.weight,
      },
    });
    if (!j.shipment_id) throw new Error(`Shiprocket didn’t create the shipment${j.status ? ` (${j.status})` : ""}`);
    srOrderId = String(j.order_id);
    srShipmentId = String(j.shipment_id);
    await db.order.update({ where: { id: order.id }, data: { srOrderId, srShipmentId } });
  }

  if (!awb) {
    const j = await sr<{ awb_assign_status?: number; response?: { data?: { awb_code?: string; courier_name?: string; awb_assign_error?: string } }; message?: string }>("/courier/assign/awb", { body: { shipment_id: srShipmentId } });
    const data = j.response?.data;
    if (!data?.awb_code) throw new Error(data?.awb_assign_error || j.message || "No courier could be assigned (check the wallet balance and pincode)");
    awb = data.awb_code;
    await db.order.update({ where: { id: order.id }, data: { awb, courierName: data.courier_name ?? null, trackStatus: "AWB ASSIGNED", trackedAt: new Date() } });
  }

  // Pickup and label: not fatal if they fail, the admin can do them in Shiprocket too.
  const notes: string[] = [];
  try {
    await sr("/courier/generate/pickup", { body: { shipment_id: [srShipmentId] } });
  } catch (e) {
    if (!/already/i.test(String(e))) notes.push(`Pickup: ${(e as Error).message}`);
  }
  try {
    const j = await sr<{ label_url?: string }>("/courier/generate/label", { body: { shipment_id: [srShipmentId] } });
    if (j.label_url) await db.order.update({ where: { id: order.id }, data: { labelUrl: j.label_url } });
  } catch (e) {
    notes.push(`Label: ${(e as Error).message}`);
  }
  return { awb, notes };
}

export type TrackEvent = { date: string; activity: string; location: string };

/** Asks Shiprocket for the latest tracking and saves it on the order. */
export async function refreshTracking(order: Pick<Order, "id" | "awb" | "status" | "paymentMethod">) {
  if (!order.awb) return null;
  const j = await sr<{ tracking_data?: { shipment_track?: { current_status?: string }[]; shipment_track_activities?: { date: string; activity: string; location: string }[] } }>(
    `/courier/track/awb/${encodeURIComponent(order.awb)}`,
  );
  const t = j.tracking_data;
  const status = t?.shipment_track?.[0]?.current_status;
  const events = (t?.shipment_track_activities ?? []).slice(0, 30).map((a) => ({ date: a.date, activity: a.activity, location: a.location }));
  return saveTracking(order, status, events.length ? events : undefined);
}

/** Stores a courier status and moves our order along (shipped → delivered). Never moves an order backwards. */
export async function saveTracking(order: Pick<Order, "id" | "status" | "paymentMethod">, status: string | undefined, events?: TrackEvent[]) {
  if (!status) return null;
  const next = orderStatusFor(status);
  const rank: OrderStatus[] = ["NEW", "CONFIRMED", "SHIPPED", "DELIVERED"];
  const move = next && order.status !== "CANCELLED" && rank.indexOf(next) > rank.indexOf(order.status);
  const saved = await db.order.update({
    where: { id: order.id },
    data: {
      trackStatus: status.toUpperCase(),
      trackedAt: new Date(),
      ...(events ? { trackEvents: events } : {}),
      ...(move ? { status: next } : {}),
      // cash collected by the courier on delivery
      ...(move && next === "DELIVERED" && order.paymentMethod === "COD" ? { paymentStatus: "PAID" as const } : {}),
    },
  });
  if (move) {
    await notify({ kind: "order.status", number: saved.number, phone: saved.phone, email: saved.email, text: `Order status: ${next}` });
    if (next === "SHIPPED" || next === "DELIVERED") await sendOrderEmail(saved.id, next === "SHIPPED" ? "shipped" : "delivered");
  }
  return saved;
}

function orderStatusFor(s: string): OrderStatus | null {
  const u = s.toUpperCase();
  if (u.includes("RTO")) return null; // returning to us: leave our status for the team to decide
  if (u === "DELIVERED") return "DELIVERED";
  if (/PICKED UP|IN TRANSIT|SHIPPED|OUT FOR DELIVERY|REACHED|DELAYED|MISROUTED|UNDELIVERED/.test(u)) return "SHIPPED";
  return null;
}

/** Public tracking page on Shiprocket for an AWB. */
export const trackingUrl = (awb: string) => `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`;

/** Cancels the order in Shiprocket (before pickup the courier booking is dropped and the wallet credited back). */
export async function cancelShiprocketOrder(srOrderId: string) {
  await sr("/orders/cancel", { body: { ids: [Number(srOrderId)] } });
}
