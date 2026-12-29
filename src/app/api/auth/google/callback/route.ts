import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { CUSTOMER_COOKIE, customerCookieOptions, safeNext, signCustomer } from "@/lib/customer";
import { siteOrigin } from "@/lib/origin";

/**
 * Google sends the shopper back here. We check the state, swap the code for the shopper's Google profile,
 * create or update their customer record, link earlier guest orders placed with the same (verified) email,
 * and sign them in.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  const jar = await cookies();
  const saved = (() => {
    try {
      return JSON.parse(jar.get("g_oauth")?.value ?? "") as { state: string; next: string };
    } catch {
      return null;
    }
  })();
  const fail = (why: string) => {
    const r = NextResponse.redirect(`${origin}/account?signin=${why}`);
    r.cookies.delete("g_oauth");
    return r;
  };
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return fail(url.searchParams.get("error") === "access_denied" ? "cancelled" : "failed");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token.access_token) return fail("failed");

  const info = (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${token.access_token}` } })
    .then((r) => r.json())
    .catch(() => ({}))) as { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
  if (!info.sub || !info.email || !info.email_verified) return fail("failed");
  const email = info.email.toLowerCase();

  const existing = await db.customer.findFirst({ where: { OR: [{ googleId: info.sub }, { email }] } });
  const data = { googleId: info.sub, email, name: info.name ?? "", picture: info.picture ?? null, lastLogin: new Date() };
  const customer = existing ? await db.customer.update({ where: { id: existing.id }, data }) : await db.customer.create({ data });

  // Earlier guest orders with the same email now show under "My orders".
  await db.order.updateMany({ where: { customerId: null, email: { equals: email, mode: "insensitive" } }, data: { customerId: customer.id } });

  const res = NextResponse.redirect(`${origin}${safeNext(saved.next)}`);
  res.cookies.set(CUSTOMER_COOKIE, await signCustomer(customer.id), customerCookieOptions);
  res.cookies.delete("g_oauth");
  return res;
}
