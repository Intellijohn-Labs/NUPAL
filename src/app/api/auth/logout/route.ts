import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE } from "@/lib/customer";
import { siteOrigin } from "@/lib/origin";

/** Signs the shopper out (admin sessions are not touched). */
export async function POST(req: Request) {
  const res = NextResponse.redirect(`${siteOrigin(req)}/account`, 303);
  res.cookies.delete(CUSTOMER_COOKIE);
  return res;
}
