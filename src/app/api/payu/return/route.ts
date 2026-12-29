import { NextResponse } from "next/server";
import { settlePayu } from "@/lib/payu-orders";
import { isBookingTxn, settleBookingPayu } from "@/lib/payu-bookings";
import { isServiceTxn, settleServicePayu } from "@/lib/payu-services";
import { siteOrigin } from "@/lib/origin";

/** PayU sends the customer back here (success and failure) with the payment result as a form post. */
export async function POST(req: Request) {
  const form = await req.formData();
  const fields = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const base = siteOrigin(req);
  if (isServiceTxn(fields.txnid)) {
    // Pay for services
    const s = await settleServicePayu(fields);
    if (!s) return NextResponse.redirect(`${base}/pay-for-services?payment=error`, 303);
    return NextResponse.redirect(`${base}/pay-for-services/receipt/${s.id}`, 303);
  }
  if (isBookingTxn(fields.txnid)) {
    // consultation fee
    const b = await settleBookingPayu(fields);
    if (!b) return NextResponse.redirect(`${base}/consult?payment=error`, 303);
    return NextResponse.redirect(`${base}/consult/booking/${b.bookingId}`, 303);
  }
  const r = await settlePayu(fields);
  if (!r) return NextResponse.redirect(`${base}/checkout?payment=error`, 303);
  return NextResponse.redirect(`${base}/order/${r.orderId}?payment=${r.paid ? "success" : "failed"}`, 303);
}
