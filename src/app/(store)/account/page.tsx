import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { currentCustomer, googleSignInEnabled } from "@/lib/customer";
import { inr } from "@/lib/format";
import { GoogleButton } from "@/components/store/GoogleButton";
import { waDigits as toWaDigits } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Your account" };

const STATUS: Record<string, string> = { NEW: "Order placed", CONFIRMED: "Confirmed", SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled" };
const PAY: Record<string, string> = { PAID: "Paid", PENDING: "Payment pending", FAILED: "Payment failed", REFUNDED: "Refunded" };

/** Account: Google sign-in (optional) with "My orders", quick help for orders, and the main links. */
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ signin?: string }> }) {
  const [s, pages, me, sp] = await Promise.all([
    getSettings(),
    db.page.findMany({ where: { published: true, inFooter: true }, orderBy: { title: "asc" }, select: { title: true, slug: true } }),
    currentCustomer(),
    searchParams,
  ]);
  const orders = me ? await db.order.findMany({ where: { customerId: me.id }, orderBy: { createdAt: "desc" }, take: 50, include: { items: { select: { qty: true } } } }) : [];
  const wa = toWaDigits(s.whatsappNumber);
  const row = "flex min-h-[56px] items-center justify-between gap-3 border-b border-line px-1 text-[16px] last:border-0";
  return (
    <div className="container-x max-w-[640px] py-10 sm:py-14">
      <h1 className="text-[clamp(30px,4vw,44px)]">Your account</h1>

      {me ? (
        <>
          <div className="mt-6 flex items-center gap-4 rounded-3xl bg-white p-5 sm:p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {me.picture ? <img src={me.picture} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-full" /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-mist text-xl font-semibold text-forest">{(me.name || me.email)[0].toUpperCase()}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{me.name || "Signed in"}</p>
              <p className="truncate text-sm text-muted">{me.email}</p>
            </div>
            <form action="/api/auth/logout" method="post">
              <button className="btn-outline h-11 px-4 text-sm">Sign out</button>
            </form>
          </div>

          <section aria-labelledby="my-orders-h" className="mt-6 rounded-3xl bg-white p-5 sm:p-6">
            <h2 id="my-orders-h" className="font-sans text-lg font-semibold">My orders</h2>
            {orders.length ? (
              <ul className="mt-3">
                {orders.map((o) => (
                  <li key={o.id} className="border-b border-line last:border-0">
                    <Link href={`/order/${o.id}`} className="flex min-h-[64px] items-center justify-between gap-3 py-2 hover:text-forest">
                      <span className="min-w-0">
                        <span className="block font-medium">Order #{o.number}</span>
                        <span className="block text-sm text-muted">
                          {o.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {o.items.reduce((n, i) => n + i.qty, 0)} item{o.items.reduce((n, i) => n + i.qty, 0) === 1 ? "" : "s"} · {o.paymentMethod === "ONLINE" ? PAY[o.paymentStatus] : "Cash on delivery"}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold">{inr(o.total)}</span>
                        <span className={`block text-sm ${o.status === "CANCELLED" ? "text-[#a3361f]" : o.status === "DELIVERED" ? "text-forest" : "text-muted"}`}>{STATUS[o.status]}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted">No orders yet. Orders you place while signed in, or earlier ones made with {me.email}, will show here.</p>
            )}
          </section>
        </>
      ) : (
        <section className="mt-6 rounded-3xl bg-white p-5 sm:p-6">
          <h2 className="font-sans text-lg font-semibold">Sign in to see your orders</h2>
          <p className="mt-1 leading-7 text-muted">Optional: you can always buy without an account. Signing in keeps all your orders in one place.</p>
          {sp.signin === "failed" && <p role="alert" className="mt-3 rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">Google sign-in didn’t work. Please try again.</p>}
          {googleSignInEnabled() ? <GoogleButton next="/account" className="mt-4" /> : <p className="mt-3 text-sm text-muted">Sign-in is coming soon.</p>}
        </section>
      )}

      <section aria-labelledby="orders-h" className="mt-8 rounded-3xl bg-white p-5 sm:p-6">
        <h2 id="orders-h" className="font-sans text-lg font-semibold">Track my order</h2>
        <p className="mt-1 leading-7 text-muted">
          See where your order is with your order number and phone number. Need help? Our team is a message away.
        </p>
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <Link href="/track" className="btn-primary">Track your order</Link>
          {wa && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Hello NUPAL, I’d like to check my order status.")}`} target="_blank" rel="noopener noreferrer" className="btn-outline">
              Ask on WhatsApp
            </a>
          )}
          {s.phone && <a href={`tel:${s.phone.split(",")[0].replace(/\s/g, "")}`} className="btn-outline">Call {s.phone.split(",")[0]}</a>}
        </div>
      </section>

      <ul className="mt-6 rounded-3xl bg-white px-5 py-2 sm:px-6">
        {[
          ["My cart", "/cart"],
          ["Book a consultation", "/consult"],
          ["Our Story", "/our-story"],
          ...pages.map((p) => [p.title, `/${p.slug}`]),
        ].map(([label, href]) => (
          <li key={href}>
            <Link href={href} className={row}>
              {label}
              <span aria-hidden="true" className="text-muted">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
