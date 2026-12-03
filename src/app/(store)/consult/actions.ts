"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getSlots } from "@/lib/slots";
import { dateTimeLabel, istToUtc, todayIST } from "@/lib/time";
import { notify } from "@/lib/notify";
import { after } from "next/server";
import { ensureMeet, sendBookingEmail } from "@/lib/booking-meet";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { payuEnabled, payuForm } from "@/lib/payu";
import { BOOKING_TXN_PREFIX } from "@/lib/payu-bookings";

const schema = z.object({
  typeId: z.string().min(1),
  doctorId: z.string().min(1), // doctor id or "any"
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  min: z.number().int().min(0).max(1439),
  name: z.string().trim().min(2, "Enter your full name."),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit WhatsApp number."),
  age: z.number({ invalid_type_error: "Enter your age as a number, or leave it empty." }).int().min(0, "Enter a valid age, or leave it empty.").max(120, "Enter a valid age, or leave it empty.").nullable().optional(),
  concern: z.string().trim().max(60).optional(), // optional chip in step 1
  email: z.string().trim().email("Enter a valid email, or leave it empty.").optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional(),
});

export type BookingInput = z.infer<typeof schema>;
export type BookingResult =
  | { ok: true; number: number; doctor: string; type: string; when: string; fee: number | null; status: string; email: string | null; meetLink: string | null; payu?: { action: string; fields: Record<string, string> } }
  | { ok: false; error: string };

export async function createBooking(input: BookingInput): Promise<BookingResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.date < todayIST()) return { ok: false, error: "Please pick a date from today onwards." };

  const type = await db.consultationType.findUnique({ where: { id: d.typeId } });
  if (!type || !type.active) return { ok: false, error: "This consultation type is not available. Please choose another." };
  if (type.key === "video" && !d.email) return { ok: false, error: "Enter your email: we send the video call link there." };

  const slots = await getSlots(d.date, d.typeId, d.doctorId);
  const slot = slots.find((s) => s.min === d.min);
  if (!slot) return { ok: false, error: "Sorry, that time was just taken. Please pick another slot." };
  const doctorId = d.doctorId === "any" ? slot.doctorIds[0] : d.doctorId;
  const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) return { ok: false, error: "Doctor not found." };

  const paid = type.fee != null && type.fee > 0;
  if (paid && !payuEnabled()) return { ok: false, error: "Online payment is not available right now. Please try again later or message us on WhatsApp." };
  if (paid && !d.email) return { ok: false, error: "Enter your email for the payment receipt and your video call link." };
  const payuTxnId = paid ? `${BOOKING_TXN_PREFIX}${Date.now().toString(36)}${randomBytes(4).toString("hex")}`.toUpperCase() : null;
  const booking = await db.booking.create({
    data: {
      doctorId,
      typeId: type.id,
      startsAt: istToUtc(d.date, d.min),
      durationMin: type.durationMin,
      name: d.name,
      phone: d.phone,
      age: d.age ?? null,
      concern: d.concern || "",
      email: d.email || null,
      notes: d.notes || null,
      fee: type.fee,
      status: paid ? "PENDING_PAYMENT" : "CONFIRMED",
      payuTxnId,
    },
  });
  const when = dateTimeLabel(booking.startsAt);

  if (paid) {
    // Fee first: PayU sends the patient back to /api/payu/return, which confirms the booking, makes the Meet
    // link and emails it. Unpaid bookings hold the slot for 20 minutes.
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
    const payu = payuForm({
      txnid: payuTxnId!,
      amount: type.fee!,
      productinfo: `NUPAL consultation #${booking.number}`,
      firstname: d.name.split(/\s+/)[0].slice(0, 60),
      email: d.email!,
      phone: d.phone,
      orderId: booking.id,
      baseUrl: `${proto}://${host}`,
    });
    return { ok: true, number: booking.number, doctor: doctor.name, type: type.name, when, fee: type.fee, status: booking.status, email: booking.email, meetLink: null, payu };
  }
  await notify({
    kind: "booking.created",
    number: booking.number,
    phone: booking.phone,
    email: booking.email,
    text: `${type.name} with ${doctor.name} on ${when}`,
  });
  // Video: create the Google Meet link now (a second or two) so the patient sees it straight away.
  const meetLink = booking.status === "CONFIRMED" ? await ensureMeet(booking.id) : null;
  after(() => sendBookingEmail(booking.id, "confirmed"));
  return { ok: true, number: booking.number, doctor: doctor.name, type: type.name, when, fee: type.fee, status: booking.status, email: booking.email, meetLink };
}
