import Link from "next/link";
import { notFound } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import { requireArea } from "@/lib/auth";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { PageHeader, Pill } from "@/components/admin/PageHeader";
import { ConfirmButton } from "@/components/admin/ui";
import { refreshOrderTracking, retryRefund, setOrderPayment, setOrderStatus, shipWithShiprocket } from "../actions";
import { pickupLocations, shiprocketEnabled, trackingUrl, type PickupLocation, type TrackEvent } from "@/lib/shiprocket";
import { ORDER_STATUS_TONE as STATUS_TONE } from "@/components/admin/orderStatus";

const FLOW: OrderStatus[] = ["NEW", "CONFIRMED", "SHIPPED", "DELIVERED"];

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireArea("orders");
  const o = await db.order.findUnique({ where: { id: (await params).id }, include: { items: true } });
  if (!o) notFound();
  const sp = await searchParams;
  const nextStatus = FLOW[FLOW.indexOf(o.status) + 1];
  const sr = shiprocketEnabled();
  let pickups: PickupLocation[] = [];
  let pickupErr = "";
  if (sr && !o.awb && o.status !== "CANCELLED") {
    try {
      pickups = await pickupLocations();
    } catch (e) {
      pickupErr = (e as Error).message;
    }
  }
  const events = (Array.isArray(o.trackEvents) ? o.trackEvents : []) as TrackEvent[];

  return (
    <>
      <PageHeader title={`Order #${o.number}`} subtitle={o.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}>
        <Link href="/admin/orders" className="a-btn-ghost">All orders</Link>
      </PageHeader>
      <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="a-card">
          <table className="w-full text-sm">
            <thead><tr><th className="a-th">Item</th><th className="a-th">Qty</th><th className="a-th text-right">Amount</th></tr></thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id}><td className="a-td">{i.productName} · {i.variantLabel}<span className="block text-[13px] text-[#56685d]">{inr(i.price)} each</span></td><td className="a-td">{i.qty}</td><td className="a-td text-right">{inr(i.price * i.qty)}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex flex-col gap-1 border-t border-[#e8eeea] pt-3 text-sm">
            <p className="flex justify-between"><span>Subtotal</span><span>{inr(o.subtotal)}</span></p>
            <p className="flex justify-between"><span>Delivery</span><span>{o.shipping ? inr(o.shipping) : "Free"}</span></p>
            {o.codCharge > 0 && <p className="flex justify-between"><span>COD charge</span><span>{inr(o.codCharge)}</span></p>}
            <p className="flex justify-between text-base font-bold"><span>Total</span><span>{inr(o.total)}</span></p>
          </div>
        </section>
        <div className="flex flex-col gap-5">
          <section className="a-card flex flex-col gap-3">
            <div className="flex items-center justify-between"><h2 className="font-sans text-lg font-semibold">Status</h2><Pill tone={STATUS_TONE[o.status]}>{o.status}</Pill></div>
            <div className="flex flex-wrap gap-2">
              {nextStatus && o.status !== "CANCELLED" && (
                <form action={setOrderStatus.bind(null, o.id, nextStatus)}><button className="a-btn">Mark {nextStatus.toLowerCase()}</button></form>
              )}
              {o.status !== "CANCELLED" && o.status !== "DELIVERED" && (
                <form action={setOrderStatus.bind(null, o.id, "CANCELLED")}><ConfirmButton message={`Cancel order #${o.number}?${o.paymentMethod === "ONLINE" && o.paymentStatus === "PAID" ? ` ${inr(o.total)} will be refunded to the customer through PayU.` : ""}${o.srOrderId ? " The Shiprocket order will be cancelled too." : ""}`}>Cancel order</ConfirmButton></form>
              )}
              {o.status === "CANCELLED" && o.paymentStatus !== "REFUNDED" && <form action={setOrderStatus.bind(null, o.id, "NEW")}><button className="a-btn-ghost">Restore order</button></form>}
              {o.status === "CANCELLED" && o.paymentMethod === "ONLINE" && o.paymentStatus === "PAID" && o.paymentRef && (
                <form action={retryRefund.bind(null, o.id)}><ConfirmButton className="a-btn" message={`Refund ${inr(o.total)} to the customer through PayU?`}>Refund {inr(o.total)} via PayU</ConfirmButton></form>
              )}
            </div>
            {o.status !== "CANCELLED" && o.status !== "DELIVERED" && o.paymentMethod === "ONLINE" && o.paymentStatus === "PAID" && (
              <p className="text-[13px] text-[#56685d]">Cancelling refunds {inr(o.total)} to the customer through PayU{o.srOrderId ? " and cancels the Shiprocket order" : ""}.</p>
            )}
            {sp.cancelled && <p className="rounded-lg bg-[#e6f3ea] px-3 py-2 text-sm text-[#1f5c36]">{sp.cancelled === "refunded" ? `Refund of ${inr(o.total)} sent to PayU. It reaches the customer in about 5–7 working days.` : "Order cancelled."}</p>}
            {sp.cancelerr && <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">{sp.cancelerr}</p>}
            {sp.refunderr && <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">Order cancelled, but the refund didn’t go through: {sp.refunderr}</p>}
            {o.cancelledBy && <p className="text-[13px] text-[#56685d]">Cancelled by {o.cancelledBy}{o.cancelledAt ? ` on ${o.cancelledAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}.</p>}
            {o.refundRef && <p className="text-[13px] text-[#56685d]">PayU refund request {o.refundRef}{o.refundedAt ? ` · ${o.refundedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}</p>}
            <p className="text-sm">Payment: {o.paymentMethod} · <span className="font-semibold">{o.paymentStatus.toLowerCase()}</span></p>
            {o.paymentStatus !== "PAID" && <form action={setOrderPayment.bind(null, o.id, "PAID")}><button className="a-btn-ghost">Mark as paid</button></form>}
          </section>
          <section className="a-card flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between"><h2 className="font-sans text-lg font-semibold">Shipping</h2>{o.trackStatus && <Pill tone="blue">{o.trackStatus}</Pill>}</div>
            {sp.ship === "ok" && <p className="rounded-lg bg-[#e6f3ea] px-3 py-2 text-[#1f5c36]">Shipped with Shiprocket. AWB {o.awb}.</p>}
            {sp.shipnote && <p className="rounded-lg bg-[#fdf3dc] px-3 py-2 text-[#7a5a12]">{sp.shipnote} — finish this step in Shiprocket.</p>}
            {sp.shiperr && <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-[#a3361f]">Shiprocket: {sp.shiperr}</p>}
            {o.awb ? (
              <>
                <p>Courier: <span className="font-semibold">{o.courierName ?? "—"}</span><br />AWB: <a className="font-semibold text-[#2e6b47]" href={trackingUrl(o.awb)} target="_blank" rel="noopener noreferrer">{o.awb}</a></p>
                <div className="flex flex-wrap gap-2">
                  {o.labelUrl && <a className="a-btn" href={o.labelUrl} target="_blank" rel="noopener noreferrer">Print label</a>}
                  <form action={refreshOrderTracking.bind(null, o.id)}><button className="a-btn-ghost">Refresh tracking</button></form>
                </div>
                {o.trackedAt && <p className="text-[13px] text-[#56685d]">Updated {o.trackedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>}
                {events.length > 0 && (
                  <ol className="flex flex-col gap-2 border-t border-[#e8eeea] pt-3">
                    {events.slice(0, 8).map((e, i) => (
                      <li key={i}><span className="font-semibold">{e.activity}</span><span className="block text-[13px] text-[#56685d]">{e.location} · {e.date}</span></li>
                    ))}
                  </ol>
                )}
              </>
            ) : o.status === "CANCELLED" ? (
              <p className="text-[#56685d]">Cancelled orders can’t be shipped.</p>
            ) : !sr ? (
              <p className="text-[#56685d]">Shiprocket isn’t connected. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in Vercel.</p>
            ) : o.paymentMethod === "ONLINE" && o.paymentStatus !== "PAID" ? (
              <p className="text-[#56685d]">Waiting for the online payment before shipping.</p>
            ) : pickupErr ? (
              <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-[#a3361f]">Shiprocket: {pickupErr}</p>
            ) : (
              <form action={shipWithShiprocket.bind(null, o.id)} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">Pickup from
                  <select name="pickup" className="a-input" required>
                    {pickups.map((p) => <option key={p.name} value={p.name}>{p.name} – {p.city} {p.pincode}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([["weight", "Weight kg", 0.5, "0.01"], ["length", "L cm", 15, "1"], ["breadth", "B cm", 10, "1"], ["height", "H cm", 10, "1"]] as const).map(([n, l, d, step]) => (
                    <label key={n} className="flex flex-col gap-1 text-[13px]">{l}<input name={n} type="number" min="0" step={step} defaultValue={d} className="a-input" required /></label>
                  ))}
                </div>
                <p className="text-[13px] text-[#56685d]">Shiprocket picks the recommended courier, books the pickup and makes the label. Shipping is charged to the Shiprocket wallet.</p>
                <button className="a-btn" disabled={!pickups.length}>Ship with Shiprocket</button>
                {!pickups.length && <p className="text-[13px] text-[#a3361f]">Add a pickup address in Shiprocket first.</p>}
              </form>
            )}
          </section>
          <section className="a-card text-sm leading-6">
            <h2 className="mb-2 font-sans text-lg font-semibold">Customer</h2>
            <p className="font-semibold">{o.customerName}</p>
            <p><a className="text-[#2e6b47]" href={`https://wa.me/91${o.phone}`} target="_blank" rel="noopener noreferrer">+91 {o.phone}</a>{o.email ? ` · ${o.email}` : ""}</p>
            <p className="mt-2">{o.address}<br />{o.city}{o.district && o.district !== o.city ? `, ${o.district}` : ""}, {o.state} – {o.pincode}</p>
            {o.notes && <p className="mt-2 rounded-lg bg-[#f3f6f4] p-2">Note: {o.notes}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
