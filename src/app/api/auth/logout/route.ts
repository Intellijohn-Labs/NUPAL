import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE } from "@/lib/customer";

/** Signs the shopper out (admin sessions are not touched). */
export async function POST(req: Request) {
  const res = NextResponse.redirect(`${new URL(req.url).origin}/account`, 303);
  res.cookies.delete(CUSTOMER_COOKIE);
  return res;
}
