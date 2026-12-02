import "server-only";
import { importPKCS8, SignJWT } from "jose";

/*
 * Google Calendar + Meet through a service account with domain-wide delegation
 * (Google Cloud project "nupal-bookings", service account nupal-website-calendar@…,
 * allowed in admin.google.com for the scope calendar.events only).
 * Vercel / .env:
 *   GOOGLE_CALENDAR_KEY   the service account's JSON key (as is, or base64 of it)
 *   GOOGLE_CALENDAR_USER  whose calendar holds the bookings (default info@nupalremedies.com)
 */
const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type Key = { client_email: string; private_key: string };
const cached = new Map<string, { token: string; exp: number }>(); // per calendar user

function key(): Key | null {
  const raw = process.env.GOOGLE_CALENDAR_KEY?.trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const k = JSON.parse(json) as Key;
    return k.client_email && k.private_key ? k : null;
  } catch {
    return null;
  }
}

export const calendarEnabled = () => key() !== null;
const calendarUser = () => process.env.GOOGLE_CALENDAR_USER?.trim() || "info@nupalremedies.com";

/** Access token acting as a Workspace user (default: the clinic calendar), cached until a minute before it expires. */
async function accessToken(user = calendarUser()) {
  const hit = cached.get(user);
  if (hit && hit.exp > Date.now() + 60_000) return hit.token;
  const k = key();
  if (!k) throw new Error("Google Calendar is not configured.");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(k.client_email)
    .setSubject(user)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(await importPKCS8(k.private_key, "RS256"));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
  });
  const j = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!j.access_token) throw new Error(`Google sign-in failed: ${j.error_description || j.error || res.status}`);
  cached.set(user, { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });
  return j.access_token;
}

async function call<T>(url: string, init: { method: string; body?: unknown; as?: string }): Promise<T> {
  const res = await fetch(url, {
    method: init.method,
    headers: { Authorization: `Bearer ${await accessToken(init.as)}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204 || res.status === 410) return {} as T; // deleted / already gone
  const j = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Google Calendar: ${j.error?.message || res.status}`);
  return j;
}

export type MeetEvent = { eventId: string; meetLink: string };

/**
 * Creates the consultation on the clinic calendar with a Google Meet link. The patient is a guest (so they join
 * the Meet without waiting to be let in), but Google sends no invites or updates: our own emails do that.
 */
export async function createMeetEvent(e: { summary: string; description: string; start: Date; durationMin: number; attendees: string[]; requestId: string }): Promise<MeetEvent> {
  const end = new Date(e.start.getTime() + e.durationMin * 60_000);
  const j = await call<{ id?: string; hangoutLink?: string; conferenceData?: { entryPoints?: { entryPointType: string; uri: string }[] } }>(
    `${API}?conferenceDataVersion=1&sendUpdates=none`,
    {
      method: "POST",
      body: {
        summary: e.summary,
        description: e.description,
        start: { dateTime: e.start.toISOString(), timeZone: "Asia/Kolkata" },
        end: { dateTime: end.toISOString(), timeZone: "Asia/Kolkata" },
        attendees: e.attendees.map((email) => ({ email })),
        conferenceData: { createRequest: { requestId: e.requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } },
        reminders: { useDefault: true },
      },
    },
  );
  const meetLink = j.hangoutLink || j.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri;
  if (!j.id || !meetLink) throw new Error("Google didn’t return a Meet link.");
  return { eventId: j.id, meetLink };
}

/** Moves the event to a new time (no Google email; we send our own). */
export async function moveMeetEvent(eventId: string, start: Date, durationMin: number) {
  const end = new Date(start.getTime() + durationMin * 60_000);
  await call(`${API}/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "PATCH",
    body: { start: { dateTime: start.toISOString(), timeZone: "Asia/Kolkata" }, end: { dateTime: end.toISOString(), timeZone: "Asia/Kolkata" } },
  });
}

/** Removes the event (no Google email; we send our own). */
export async function cancelMeetEvent(eventId: string) {
  await call(`${API}/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: "DELETE" });
}

/**
 * Sets reminders on one guest's own copy of the event (a nupalremedies.com user, e.g. the doctor):
 * an email and a pop-up the given minutes before. The event appears in their calendar automatically.
 */
export async function setGuestReminders(guestEmail: string, eventId: string, minutes = 30) {
  await call(`${API}/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "PATCH",
    as: guestEmail,
    body: { reminders: { useDefault: false, overrides: [{ method: "email", minutes }, { method: "popup", minutes }] } },
  });
}
