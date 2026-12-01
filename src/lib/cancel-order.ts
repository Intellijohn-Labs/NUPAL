import "server-only";
import type { Order } from "@prisma/client";
import { db } from "./db";
import { notify } from "./notify";
import { sendOrderEmail } from "./order-emails";
import { payuRefund } from "./payu";
import { cancelShiprocketOrder, shiprocketEnabled } from "./shiprocket";

export type CancelResult = { ok: true; refunded: boolean; refundError?: string } | { ok: false; error: string };

/** Customers can cancel until the parcel is with the courier. Unpaid online orders are left to PayU's own result. */
export function customerCanCancel(o: Pick<Order, "status" | "paymentMethod" | "paymentStatus" | "trackStatus">) {
  if (o.status !== "NEW" && o.status !== "CONFIRMED") return false;
  if (o.trackStatus && !/^(AWB ASSIGNED|NEW|PICKUP SCHEDULED|PICKUP GENERATED|PICKUP QUEUED|OUT FOR PICKUP|PICKUP EXCEPTION|PICKUP RESCHEDULED|LABEL GENERATED|MANIFEST GENERATED)$/.test(o.trackStatus)) return false;
  if (o.paymentMethod === "ONLINE" && o.paymentStatus !== "PAID") return false;
  return true;
}

/**
 * Cancels an order everywhere: Shiprocket (if it was sent there), stock back, and a PayU refund for paid online
 * orders. Shiprocket must cancel first: if the courier already has it, nothing else changes.
 */
export async function cancelOrder(orderId: string, by: "customer" | "admin"): Promise<CancelResult> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "CANCELLED") return { ok: false, error: "This order is already cancelled." };
  if (order.status === "DELIVERED") return { ok: false, error: "Delivered orders can’t be cancelled." };
  if (by === "customer" && !customerCanCancel(order)) return { ok: false, error: "This order can’t be cancelled online any more. Please contact us." };

  if (order.srOrderId && shiprocketEnabled()) {
    try {
      await cancelShiprocketOrder(order.srOrderId);
    } catch (e) {
      return { ok: false, error: by === "admin" ? `Shiprocket didn’t cancel it: ${(e as Error).message}. Cancel it in Shiprocket first.` : "We couldn’t cancel the shipment automatically. Please contact us and we’ll cancel it for you." };
    }
  }

  const done = await db.$transaction(async (tx) => {
    const n = await tx.order.updateMany({ where: { id: order.id, status: { notIn: ["CANCELLED", "DELIVERED"] } }, data: { status: "CANCELLED", cancelledBy: by, cancelledAt: new Date() } });
    if (n.count === 0) return false; // cancelled at the same moment by someone else
    for (const i of order.items) if (i.variantId) await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
    return true;
  });
  if (!done) return { ok: false, error: "This order is already cancelled." };

  let refunded = false;
  let refundError: string | undefined;
  if (order.paymentMethod === "ONLINE" && order.paymentStatus === "PAID" && order.paymentRef) {
    const r = await payuRefund(order.paymentRef, order.total, `RF${order.number}T${Date.now().toString(36)}`.slice(0, 23));
    if (r.ok) {
      refunded = true;
      await db.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUNDED", refundRef: r.requestId, refundedAt: new Date() } });
    } else {
      refundError = r.error;
      console.error(`[refund] order #${order.number}: ${r.error}`);
    }
  }

  await notify({
    kind: "order.status",
    number: order.number,
    phone: order.phone,
    email: order.email,
    text: `Order cancelled by ${by}${refunded ? `; refund of ₹${order.total} started` : ""}`,
  });
  await sendOrderEmail(order.id, "cancelled");
  return { ok: true, refunded, refundError };
}

/** Retries a refund for a cancelled, paid online order (e.g. after PayU said no the first time). */
export async function refundOrder(orderId: string): Promise<{ ok: boolean; error?: string }> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.status !== "CANCELLED" || order.paymentMethod !== "ONLINE" || order.paymentStatus !== "PAID" || !order.paymentRef) return { ok: false, error: "Nothing to refund." };
  const r = await payuRefund(order.paymentRef, order.total, `RF${order.number}T${Date.now().toString(36)}`.slice(0, 23));
  if (!r.ok) return { ok: false, error: r.error };
  await db.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUNDED", refundRef: r.requestId, refundedAt: new Date() } });
  return { ok: true };
}
