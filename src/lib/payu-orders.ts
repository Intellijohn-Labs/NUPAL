import "server-only";
import { db } from "@/lib/db";
import { payuResponseValid, payuVerify } from "@/lib/payu";
import { after } from "next/server";
import { sendOrderEmail } from "@/lib/order-emails";

/**
 * Applies a PayU payment result to its order. Used by the return page and the webhook, so it is safe to run twice.
 * The order is only marked paid when PayU's own verify API says the payment succeeded for the full amount.
 * A failed payment cancels the order and puts its stock back (the customer's cart is still there to try again).
 */
export async function settlePayu(fields: Record<string, string>): Promise<{ orderId: string; paid: boolean } | null> {
  // The hash is checked when present, but the decision always comes from PayU's verify API below (our server asks
  // PayU directly with the salt), so a forged request can't mark anything paid. PayU's webhooks don't always carry
  // every field the hash needs, which is why a hash mismatch is logged rather than trusted or fatal.
  if (fields.hash && !payuResponseValid(fields)) console.warn(`[payu] hash mismatch for txnid ${fields.txnid}; confirming with verify API`);
  if (!fields.txnid) return null;
  const order = await db.order.findUnique({ where: { payuTxnId: fields.txnid }, include: { items: true } });
  if (!order) return null;
  if (order.paymentStatus === "PAID") return { orderId: order.id, paid: true };

  const v = await payuVerify(fields.txnid);
  const success = v?.status === "success" && Math.round(v.amount) === order.total;

  if (success) {
    const n = await db.order.updateMany({
      where: { id: order.id, paymentStatus: { not: "PAID" } },
      data: { paymentStatus: "PAID", status: order.status === "CANCELLED" ? "NEW" : order.status, paymentRef: v?.mihpayid ?? fields.mihpayid ?? null, paymentMode: v?.mode ?? fields.mode ?? null },
    });
    if (n.count > 0) after(() => sendOrderEmail(order.id, "placed")); // only the first time it's confirmed
    return { orderId: order.id, paid: true };
  }

  // Not paid. Only close it when PayU says it failed (a "pending" bank payment may still go through).
  const failed = v ? v.status === "failure" || v.status === "failed" || v.status === "cancel" : false; // only PayU's own answer counts
  if (failed && order.paymentStatus === "PENDING") {
    await db.$transaction(async (tx) => {
      const n = await tx.order.updateMany({ where: { id: order.id, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED", status: "CANCELLED" } });
      if (n.count === 0) return; // already handled
      for (const i of order.items) if (i.variantId) await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
    });
  }
  return { orderId: order.id, paid: false };
}
