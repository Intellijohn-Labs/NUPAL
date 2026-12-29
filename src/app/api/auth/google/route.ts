import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { googleSignInEnabled, safeNext } from "@/lib/customer";
import { siteOrigin } from "@/lib/origin";

/** Starts "Continue with Google": remembers where to return to, then sends the shopper to Google. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  if (!googleSignInEnabled()) return NextResponse.redirect(`${origin}/account?signin=unavailable`);
  const state = randomBytes(16).toString("hex");
  const next = safeNext(url.searchParams.get("next"));
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(google.toString());
  res.cookies.set("g_oauth", JSON.stringify({ state, next }), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return res;
}
