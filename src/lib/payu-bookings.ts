import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { payuResponseValid, payuVerify } from "@/lib/payu";
import { ensureMeet, sendBookingEmail } from "@/lib/booking-meet";

/** PayU transaction ids for consultation fees start with this (orders use "NP"). */
export const BOOKING_TXN_PREFIX = "NB";
export const isBookingTxn = (txnid?: string) => Boolean(txnid?.startsWith(BOOKING_TXN_PREFIX));

/**
 * Applies a PayU result to a consultation booking (return page and webhook; safe to run twice).
 * Paid only when PayU's verify API confirms the full fee. Then the booking is confirmed, the Google Meet
 * link is created and the patient is emailed. A failed payment cancels the booking and frees the slot.
 */
export async function settleBookingPayu(fields: Record<string, string>): Promise<{ bookingId: string; paid: boolean } | null> {
  if (fields.hash && !payuResponseValid(fields)) console.warn(`[payu] hash mismatch for booking txnid ${fields.txnid}; confirming with verify API`);
  if (!fields.txnid) return null;
  const b = await db.booking.findUnique({ where: { payuTxnId: fields.txnid } });
  if (!b) return null;
  if (b.paymentStatus === "PAID") return { bookingId: b.id, paid: true };

  const v = await payuVerify(fields.txnid);
  const success = v?.status === "success" && Math.round(v.amount) === (b.fee ?? 0);

  if (success) {
    const n = await db.booking.updateMany({
      where: { id: b.id, paymentStatus: { not: "PAID" } },
      data: {
        paymentStatus: "PAID",
        // a payment that arrives after the 20-minute hold still confirms the booking; the team sees it in admin
        status: "CONFIRMED",
        paymentRef: v?.mihpayid ?? fields.mihpayid ?? null,
        paymentMode: v?.mode ?? fields.mode ?? null,
      },
    });
    if (n.count > 0) {
      await ensureMeet(b.id); // the Meet link is ready when the patient lands on the booking page
      after(() => sendBookingEmail(b.id, "confirmed"));
    }
    return { bookingId: b.id, paid: true };
  }

  const failed = v ? v.status === "failure" || v.status === "failed" || v.status === "cancel" : false;
  if (failed && b.paymentStatus === "PENDING") {
    await db.booking.updateMany({ where: { id: b.id, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED", status: "CANCELLED" } });
  }
  return { bookingId: b.id, paid: false };
}
