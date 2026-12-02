import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { dateTimeLabel } from "@/lib/time";
import { settleBookingPayu } from "@/lib/payu-bookings";

export const metadata: Metadata = { title: "Your consultation", robots: { index: false } };

/** Where PayU sends the patient back after paying the consultation fee. */
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const load = () => db.booking.findUnique({ where: { id }, include: { doctor: true, type: true } });
  let b = await load();
  if (!b) notFound();
  // Payment still pending (e.g. UPI confirmed a few seconds after the patient returned): ask PayU again.
  if (b.paymentStatus === "PENDING" && b.payuTxnId) {
    await settleBookingPayu({ txnid: b.payuTxnId });
    b = (await load())!;
  }
  const paid = b.paymentStatus === "PAID";
  const failed = b.paymentStatus === "FAILED" || (b.status === "CANCELLED" && !paid && b.paymentStatus !== "REFUNDED");
  const refunded = b.paymentStatus === "REFUNDED";
  const waiting = !paid && !failed && !refunded;
  const first = b.name.split(" ")[0];

  return (
    <div className="container-x flex max-w-[640px] flex-col items-center gap-5 py-16 text-center">
      <span className={`flex h-20 w-20 items-center justify-center rounded-full ${failed || refunded ? "bg-[#a3361f]" : waiting ? "bg-[#C9A45C]" : "bg-sage"}`}>
        {failed || refunded ? (
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        ) : waiting ? (
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" /></svg>
        ) : (
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        )}
      </span>

      {refunded ? (
        <>
          <h1 className="text-4xl">Consultation cancelled</h1>
          <p className="text-lg text-muted">Booking #{b.number} is cancelled and your fee of {inr(b.fee ?? 0)} has been refunded. It usually reaches your account in 5–7 working days.</p>
        </>
      ) : failed ? (
        <>
          <h1 className="text-4xl">Payment didn’t go through</h1>
          <p className="text-lg text-muted">No money was taken, so booking #{b.number} wasn’t confirmed. Please pick a time and try again.</p>
          <Link href="/consult" className="btn-primary">Book again</Link>
        </>
      ) : waiting ? (
        <>
          <h1 className="text-4xl">Confirming your payment…</h1>
          <p className="text-lg text-muted">We’re waiting for PayU to confirm the fee for booking <span className="font-semibold text-ink">#{b.number}</span>. This page updates once it’s confirmed. If money was taken, you don’t need to pay again.</p>
        </>
      ) : (
        <>
          <h1 className="text-4xl">You’re booked, {first}!</h1>
          <p className="text-lg text-muted">
            Booking <span className="font-semibold text-ink">#{b.number}</span> is confirmed and your fee of {inr(b.fee ?? 0)} is paid.
            {b.email ? ` We’ve emailed the details to ${b.email}.` : ""}
          </p>
        </>
      )}

      <div className="w-full rounded-2xl bg-cream p-5 text-left text-[15px] leading-7">
        <p>{b.type.name} with <span className="font-semibold">{b.doctor.name}</span></p>
        <p>{dateTimeLabel(b.startsAt)} · {b.durationMin} minutes</p>
        {paid && b.meetingLink ? (
          <>
            <p className="mt-2 text-sage-dark">Join from your phone or computer a couple of minutes early.</p>
            <a href={b.meetingLink} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3 inline-flex">Join Google Meet</a>
          </>
        ) : paid ? (
          <p className="mt-2 text-sage-dark">We’ll email your video call link before the consultation.</p>
        ) : null}
      </div>
      {paid && <p className="text-sm text-muted">Didn’t get the email? Check your Spam or Promotions folder.</p>}
      {!failed && <Link href="/shop" className="btn-outline">Continue shopping</Link>}
      {waiting && <meta httpEquiv="refresh" content="8" />}
    </div>
  );
}
