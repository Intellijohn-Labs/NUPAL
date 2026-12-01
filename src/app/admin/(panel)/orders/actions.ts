"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatus, PaymentStatus } from "@prisma/client";
import { requireArea } from "@/lib/auth";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { redirect } from "next/navigation";
import { refreshTracking, shipOrder } from "@/lib/shiprocket";
import { cancelOrder, refundOrder } from "@/lib/cancel-order";
import { sendOrderEmail } from "@/lib/order-emails";

export async function setOrderStatus(id: string, status: OrderStatus) {
  await requireArea("orders");
  if (status === "CANCELLED") return cancelFromAdmin(id);
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return;
  if (order.status === "CANCELLED" && order.paymentStatus === "REFUNDED") return; // refunded orders stay cancelled
  await db.$transaction(async (tx) => {
    // Restoring a cancelled order takes its stock again (cancelling is handled by cancelOrder).
    if (order.status === "CANCELLED") {
      for (const i of order.items) if (i.variantId) await tx.variant.update({ where: { id: i.variantId }, data: { stock: { decrement: i.qty } } });
    }
    await tx.order.update({
      where: { id },
      data: {
        status,
        ...(order.status === "CANCELLED" ? { cancelledBy: null, cancelledAt: null } : {}),
        ...(status === "DELIVERED" && order.paymentMethod === "COD" ? { paymentStatus: "PAID" } : {}),
      },
    });
  });
  await notify({ kind: "order.status", number: order.number, phone: order.phone, email: order.email, text: `Order status: ${status}` });
  if ((status === "SHIPPED" || status === "DELIVERED") && order.status !== status) await sendOrderEmail(id, status === "SHIPPED" ? "shipped" : "delivered");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
}

export async function setOrderPayment(id: string, paymentStatus: PaymentStatus) {
  await requireArea("orders");
  await db.order.update({ where: { id }, data: { paymentStatus } });
  revalidatePath(`/admin/orders/${id}`);
}

/** Ships the order with Shiprocket: creates it there, assigns a courier (AWB), books pickup and makes the label. */
export async function shipWithShiprocket(id: string, form: FormData) {
  await requireArea("orders");
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order || order.status === "CANCELLED") return;
  const num = (k: string, d: number) => {
    const v = Number(form.get(k));
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  let msg: string;
  try {
    const r = await shipOrder(order, {
      pickup: String(form.get("pickup") ?? ""),
      weight: num("weight", 0.5),
      length: num("length", 15),
      breadth: num("breadth", 10),
      height: num("height", 10),
    });
    if (order.status === "NEW") await db.order.update({ where: { id }, data: { status: "CONFIRMED" } });
    msg = `ship=ok${r.notes.length ? `&shipnote=${encodeURIComponent(r.notes.join(" · "))}` : ""}`;
  } catch (e) {
    msg = `shiperr=${encodeURIComponent((e as Error).message.slice(0, 300))}`;
  }
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${id}?${msg}`);
}

export async function refreshOrderTracking(id: string) {
  await requireArea("orders");
  const order = await db.order.findUnique({ where: { id } });
  if (!order?.awb) return;
  let msg = "";
  try {
    await refreshTracking(order);
  } catch (e) {
    msg = `?shiperr=${encodeURIComponent((e as Error).message.slice(0, 300))}`;
  }
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}${msg}`);
}

/** Cancel from admin: cancels in Shiprocket, returns stock and refunds paid online orders through PayU. */
async function cancelFromAdmin(id: string) {
  const r = await cancelOrder(id, "admin");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  const q = !r.ok ? `cancelerr=${encodeURIComponent(r.error)}` : r.refundError ? `refunderr=${encodeURIComponent(r.refundError)}` : `cancelled=${r.refunded ? "refunded" : "1"}`;
  redirect(`/admin/orders/${id}?${q}`);
}

export async function retryRefund(id: string) {
  await requireArea("orders");
  const r = await refundOrder(id);
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}?${r.ok ? "cancelled=refunded" : `refunderr=${encodeURIComponent(r.error ?? "Refund failed")}`}`);
}
