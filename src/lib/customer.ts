import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";

/*
 * Shopper sign-in (Google). Separate from the admin session: its own cookie and token audience,
 * so a customer token can never open the admin panel.
 */
export const CUSTOMER_COOKIE = "nupal_customer";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days
const AUD = "customer";

const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET is missing or too short.");
  return new TextEncoder().encode(s);
};

export const customerCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE,
};

export const googleSignInEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export async function signCustomer(cid: string) {
  return new SignJWT({ cid }).setProtectedHeader({ alg: "HS256" }).setAudience(AUD).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(key());
}

/** The signed-in shopper, or null. */
export async function currentCustomer() {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { audience: AUD });
    return await db.customer.findUnique({ where: { id: String(payload.cid) } });
  } catch {
    return null;
  }
}

/** Only allow returning to a path on this site (no open redirects). */
export const safeNext = (n: string | null | undefined) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/account");
