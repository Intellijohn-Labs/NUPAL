"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { cancelOrder } from "@/lib/cancel-order";

export type CancelState = { ok: boolean; message: string } | null;

/** Customer cancellation: the order number plus the phone used at checkout proves it's theirs. */
export async function cancelMyOrder(_prev: CancelState, form: FormData): Promise<CancelState> {
  const number = Number(String(form.get("number") ?? "").replace(/\D/g, ""));
  const phone = String(form.get("phone") ?? "").replace(/\D/g, "").slice(-10);
  if (!number || phone.length !== 10) return { ok: false, message: "Enter the 10-digit phone number used for this order." };
  const order = await db.order.findUnique({ where: { number }, select: { id: true, phone: true, total: true } });
  if (!order || order.phone.replace(/\D/g, "").slice(-10) !== phone) return { ok: false, message: "That phone number doesn’t match this order." };

  const r = await cancelOrder(order.id, "customer");
  revalidatePath(`/order/${order.id}`);
  if (!r.ok) return { ok: false, message: r.error };
  if (r.refunded) return { ok: true, message: `Order #${number} is cancelled. Your refund of ₹${order.total} has started and usually reaches your account in 5–7 working days.` };
  if (r.refundError) return { ok: true, message: `Order #${number} is cancelled. Our team will send your refund of ₹${order.total} shortly.` };
  return { ok: true, message: `Order #${number} is cancelled.` };
}
