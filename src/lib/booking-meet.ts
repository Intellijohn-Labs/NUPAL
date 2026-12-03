import "server-only";
import { after } from "next/server";
import { db } from "./db";
import { getSettings } from "./settings";
import { sendMail } from "./mailer";
import { dateTimeLabel } from "./time";
import { calendarEnabled, cancelMeetEvent, createMeetEvent, moveMeetEvent, setGuestReminders } from "./google-calendar";

/*
 * Video consultations: a Google Meet link is created on the clinic calendar as soon as a video booking is
 * confirmed, saved on the booking, and emailed to the patient. Rescheduling moves the event; cancelling
 * removes it. Nothing here throws: if Google fails, the booking stands and the team adds a link by hand.
 */

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nupal-amber.vercel.app").replace(/\/$/, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const C = { forest: "#174D36", sage: "#567459", gold: "#A9852F", ink: "#1D2A22", muted: "#5C6B61", line: "#E3E8E0", cream: "#F6F4EC" };

const load = (id: string) => db.booking.findUnique({ where: { id }, include: { doctor: { include: { user: { select: { email: true } } } }, type: true } });

/** Creates the Meet event for a confirmed video booking that doesn't have one yet. */
export async function ensureMeet(bookingId: string) {
  try {
    const b = await load(bookingId);
    if (!b || b.type.key !== "video" || b.status !== "CONFIRMED" || b.calendarEventId || !calendarEnabled()) return b?.meetingLink ?? null;
    if (b.meetingLink) return b.meetingLink; // the team already added a link by hand
    const doctorEmail = b.doctor.email || b.doctor.user?.email || null;
    const attendees = [...new Set([b.email, doctorEmail].filter((x): x is string => Boolean(x)))];
    const ev = await createMeetEvent({
      summary: `Video consultation with ${b.doctor.name} – Nupal Ayurveda`,
      description: `Booking #${b.number}\nPatient: ${b.name}${b.age != null ? `, ${b.age}` : ""}\nConcern: ${b.concern || "Not given"}${b.notes ? `\nNote: ${b.notes}` : ""}\n\nJoin from a phone or computer a couple of minutes early.`,
      start: b.startsAt,
      durationMin: b.durationMin,
      attendees,
      requestId: `nupal-booking-${b.id}`,
    });
    await db.booking.update({ where: { id: b.id }, data: { meetingLink: ev.meetLink, calendarEventId: ev.eventId } });
    // the doctor's calendar (same Workspace): email + pop-up 30 minutes before. Google copies the event to the
    // doctor's calendar 5–15 seconds later, so this runs after the response and retries for about a minute.
    if (doctorEmail?.endsWith("@nupalremedies.com")) {
      const job = () => remindDoctor(doctorEmail, ev.eventId, b.number);
      try {
        after(job);
      } catch {
        void job(); // outside a request (scripts)
      }
    }
    return ev.meetLink;
  } catch (e) {
    console.error(`[meet] booking ${bookingId}: ${(e as Error).message}`);
    return null;
  }
}

/** Moves the Meet event after a reschedule (or creates one if it never got one). */
export async function moveMeet(bookingId: string) {
  try {
    const b = await load(bookingId);
    if (!b) return;
    if (b.calendarEventId && calendarEnabled()) await moveMeetEvent(b.calendarEventId, b.startsAt, b.durationMin);
    else await ensureMeet(bookingId);
  } catch (e) {
    console.error(`[meet] move booking ${bookingId}: ${(e as Error).message}`);
  }
}

/** Removes the Meet event when a booking is cancelled. */
export async function cancelMeet(bookingId: string) {
  try {
    const b = await db.booking.findUnique({ where: { id: bookingId } });
    if (!b?.calendarEventId) return;
    if (calendarEnabled()) await cancelMeetEvent(b.calendarEventId);
    await db.booking.update({ where: { id: b.id }, data: { calendarEventId: null, meetingLink: null } });
  } catch (e) {
    console.error(`[meet] cancel booking ${bookingId}: ${(e as Error).message}`);
  }
}

/** "Add to Google Calendar" link with the time and Meet link filled in (no Google account needed to open it). */
function calendarLink(b: { startsAt: Date; durationMin: number; meetingLink: string | null; number: number; doctor: { name: string } }) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = new Date(b.startsAt.getTime() + b.durationMin * 60_000);
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `Video consultation with ${b.doctor.name} – Nupal Ayurveda`,
    dates: `${fmt(b.startsAt)}/${fmt(end)}`,
    details: `Booking #${b.number}
Join: ${b.meetingLink ?? ""}`,
    location: b.meetingLink ?? "",
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

async function remindDoctor(email: string, eventId: string, number: number) {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 6000 : 8000));
    try {
      await setGuestReminders(email, eventId, 30);
      return;
    } catch (e) {
      if (!/not found/i.test((e as Error).message) || i === 7) {
        console.error(`[meet] doctor reminder for booking #${number}: ${(e as Error).message}`);
        return;
      }
    }
  }
}

export type BookingEmailKind = "confirmed" | "rescheduled" | "cancelled";

/** Emails the patient about their consultation (only when they gave an email). */
export async function sendBookingEmail(bookingId: string, kind: BookingEmailKind) {
  try {
    const [b, s] = await Promise.all([load(bookingId), getSettings()]);
    if (!b?.email) return false;
    const first = esc(b.name.trim().split(/\s+/)[0] || "there");
    const when = esc(dateTimeLabel(b.startsAt));
    const video = b.type.key === "video";
    const clinic = b.type.key === "clinic";
    const pending = b.status === "PENDING_PAYMENT";

    let subject: string;
    let heading: string;
    let intro: string;
    if (kind === "cancelled") {
      subject = `Consultation #${b.number} cancelled – Nupal Ayurveda`;
      heading = "Your consultation is cancelled";
      intro = `Hi ${first}, your ${esc(b.type.name.toLowerCase())} with <b>${esc(b.doctor.name)}</b> on <b>${when}</b> has been cancelled.${b.paymentStatus === "REFUNDED" && b.fee ? ` Your fee of <b>₹${b.fee}</b> has been refunded and usually reaches your account in 5–7 working days.` : ""} You can book a new time whenever you like.`;
    } else {
      subject = `${kind === "rescheduled" ? "New time for" : "Booked:"} ${b.type.name.toLowerCase()} with ${b.doctor.name} – ${dateTimeLabel(b.startsAt)}`;
      heading = kind === "rescheduled" ? "Your consultation has a new time" : `You’re booked, ${first}`;
      intro = `Your <b>${esc(b.type.name.toLowerCase())}</b> with <b>${esc(b.doctor.name)}</b> is on <b>${when}</b> (${b.durationMin} minutes).`;
      if (pending) intro += " We’ll confirm once the consultation fee is received.";
      else if (b.paymentStatus === "PAID" && b.fee) intro += ` Consultation fee <b>₹${b.fee}</b> paid.`;
    }

    let how = "";
    let button: { label: string; href: string } | null = null;
    if (kind !== "cancelled") {
      if (video && b.meetingLink) {
        how = `Join the video call from your phone or computer a couple of minutes early.<br><span style="color:${C.muted};font-size:13px">${esc(b.meetingLink)}</span><br><a href="${esc(calendarLink(b))}" style="color:${C.sage};font-size:13px">Add to Google Calendar</a>`;
        button = { label: "Join Google Meet", href: b.meetingLink };
      } else if (video) {
        how = "We’ll send your video call link before the consultation.";
      } else if (clinic) {
        how = `Please come to our clinic a few minutes early${s.address ? `:<br>${esc(s.address)}` : "."}`;
      } else {
        how = `The doctor will call you on <b>+91 ${esc(b.phone)}</b> at the booked time.`;
      }
    }

    const contact = [s.phone && `Phone ${esc(s.phone.split(",")[0].trim())}`, s.whatsappNumber && `WhatsApp ${esc(s.whatsappNumber)}`, s.email && esc(s.email)].filter(Boolean).join(" · ");
    const html = `<!doctype html><html><body style="margin:0;padding:0;background:${C.cream}">
<table role="presentation" width="100%" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:22px 28px;border-bottom:1px solid ${C.line}"><span style="font-family:Georgia,serif;font-size:22px;color:${C.forest}">Nupal Ayurveda</span><br><span style="font-size:11px;letter-spacing:2px;color:${C.gold}">SINCE 1960 · KOCHI</span></td></tr>
<tr><td style="padding:26px 28px 8px"><table role="presentation" width="100%">
<tr><td style="padding:0 0 10px;font-family:Georgia,serif;font-size:24px;color:${C.forest}">${heading}</td></tr>
<tr><td style="padding:0 0 16px;font-size:15px;line-height:23px;color:${C.ink}">${intro}</td></tr>
${how ? `<tr><td style="padding:0 0 18px"><table role="presentation" width="100%" style="background:${C.cream};border-radius:10px"><tr><td style="padding:14px 16px;font-size:14px;line-height:22px;color:${C.ink}">${how}</td></tr></table></td></tr>` : ""}
${button ? `<tr><td style="padding:0 0 22px"><a href="${esc(button.href)}" style="display:inline-block;background:${C.forest};color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:12px 22px;border-radius:999px">${button.label}</a></td></tr>` : ""}
<tr><td style="padding:0 0 22px;font-size:14px;line-height:21px;color:${C.muted}">Booking <b style="color:${C.ink}">#${b.number}</b> · ${esc(b.name)} · Concern: ${esc(b.concern || "Not given")}</td></tr>
</table></td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid ${C.line};font-size:12px;line-height:19px;color:${C.muted}">Need to change the time? Reply to this email${contact ? ` or contact us: ${contact}` : "."}<br><a href="${SITE()}/consult" style="color:${C.sage}">Book another consultation</a></td></tr>
</table></td></tr></table></body></html>`;

    const text = [
      heading.replace(/<[^>]+>/g, ""),
      intro.replace(/<[^>]+>/g, ""),
      how.replace(/<br>/g, "\n").replace(/<[^>]+>/g, ""),
      button ? `${button.label}: ${button.href}` : "",
      `Booking #${b.number}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    return sendMail({ to: b.email, subject, html, text });
  } catch (e) {
    console.error(`[mail] booking email ${kind} for ${bookingId}: ${(e as Error).message}`);
    return false;
  }
}
