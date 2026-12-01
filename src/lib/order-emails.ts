import "server-only";
import { db } from "./db";
import { getSettings } from "./settings";
import { sendMail } from "./mailer";
import { trackingUrl } from "./shiprocket";

export type OrderEmailKind = "placed" | "shipped" | "delivered" | "cancelled";

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nupal-amber.vercel.app").replace(/\/$/, "");
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const C = { forest: "#174D36", sage: "#567459", gold: "#A9852F", ink: "#1D2A22", muted: "#5C6B61", line: "#E3E8E0", cream: "#F6F4EC" };

/**
 * Emails the customer about their order (only when they gave an email). Safe to call from anywhere:
 * it never throws, so an email problem can't block an order, a payment or a webhook.
 */
export async function sendOrderEmail(orderId: string, kind: OrderEmailKind) {
  try {
    const mail = await buildOrderEmail(orderId, kind);
    return mail ? sendMail(mail) : false;
  } catch (e) {
    console.error(`[mail] order email ${kind} for ${orderId} failed: ${(e as Error).message}`);
    return false;
  }
}

/** Builds the email (subject, HTML and plain text) without sending it. Null when the order has no email. */
export async function buildOrderEmail(orderId: string, kind: OrderEmailKind) {
  {
    const [o, s] = await Promise.all([db.order.findUnique({ where: { id: orderId }, include: { items: true } }), getSettings()]);
    if (!o?.email) return null;
    const first = esc(o.customerName.trim().split(/\s+/)[0] || "there");
    const orderUrl = `${SITE()}/order/${o.id}`;
    const online = o.paymentMethod === "ONLINE";

    let subject = "";
    let heading = "";
    let intro = "";
    let button: { label: string; href: string } | null = { label: "View your order", href: orderUrl };
    let extra = "";

    if (kind === "placed") {
      subject = `Order #${o.number} confirmed – Nupal Ayurveda`;
      heading = `Thank you, ${first}!`;
      intro = online
        ? `We’ve received your payment of <b>${inr(o.total)}</b> and your order <b>#${o.number}</b> is confirmed. We’ll email you again when it ships.`
        : `Your order <b>#${o.number}</b> is placed. Please keep <b>${inr(o.total)}</b> ready to pay on delivery. We’ll email you again when it ships.`;
    } else if (kind === "shipped") {
      subject = `Order #${o.number} is on its way – Nupal Ayurveda`;
      heading = "Your order is on its way";
      intro = `Good news, ${first}! Order <b>#${o.number}</b> has been handed to the courier.${!online ? ` Please keep <b>${inr(o.total)}</b> ready to pay on delivery.` : ""}`;
      if (o.awb) {
        extra = `<tr><td style="padding:0 0 18px"><table role="presentation" width="100%" style="background:${C.cream};border-radius:10px"><tr><td style="padding:14px 16px;font-size:14px;line-height:22px;color:${C.ink}">Courier: <b>${esc(o.courierName ?? "Courier partner")}</b><br>Tracking number (AWB): <b>${esc(o.awb)}</b></td></tr></table></td></tr>`;
        button = { label: "Track your parcel", href: trackingUrl(o.awb) };
      } else button = { label: "Track your order", href: `${SITE()}/track` };
    } else if (kind === "delivered") {
      subject = `Order #${o.number} delivered – Nupal Ayurveda`;
      heading = "Delivered";
      intro = `Hi ${first}, order <b>#${o.number}</b> has been delivered. We hope it helps you feel better. If anything isn’t right, just reply to this email or message us on WhatsApp.`;
    } else {
      subject = `Order #${o.number} cancelled – Nupal Ayurveda`;
      heading = "Your order is cancelled";
      const refund =
        o.paymentStatus === "REFUNDED"
          ? ` Your refund of <b>${inr(o.total)}</b> has been started and usually reaches your account in 5–7 working days.`
          : online && o.paymentStatus === "PAID"
            ? ` Our team will send your refund of <b>${inr(o.total)}</b> shortly.`
            : "";
      intro = `Hi ${first}, order <b>#${o.number}</b> has been cancelled.${refund}`;
      button = { label: "Shop again", href: `${SITE()}/shop` };
    }

    const items = o.items
      .map(
        (i) =>
          `<tr><td style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.ink}">${esc(i.productName)} <span style="color:${C.muted}">· ${esc(i.variantLabel)} × ${i.qty}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.ink};white-space:nowrap">${inr(i.price * i.qty)}</td></tr>`,
      )
      .join("");
    const row = (l: string, v: string, bold = false) =>
      `<tr><td style="padding:4px 0;font-size:14px;color:${bold ? C.ink : C.muted};${bold ? "font-weight:bold" : ""}">${l}</td><td align="right" style="padding:4px 0;font-size:14px;color:${C.ink};${bold ? "font-weight:bold" : ""}">${v}</td></tr>`;
    const paidLabel = online ? (o.paymentStatus === "REFUNDED" ? "Refunded" : o.paymentStatus === "PAID" ? "Paid online" : "Online payment") : "Cash on delivery";
    const address = [o.address, `${o.city}${o.district && o.district !== o.city ? `, ${o.district}` : ""}`, `${o.state} – ${o.pincode}`].map(esc).join("<br>");
    const contact = [s.phone && `Phone ${esc(s.phone.split(",")[0].trim())}`, s.whatsappNumber && `WhatsApp ${esc(s.whatsappNumber)}`, s.email && esc(s.email)].filter(Boolean).join(" · ");

    const html = `<!doctype html><html><body style="margin:0;padding:0;background:${C.cream}">
<table role="presentation" width="100%" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:22px 28px;border-bottom:1px solid ${C.line}"><span style="font-family:Georgia,serif;font-size:22px;color:${C.forest}">Nupal Ayurveda</span><br><span style="font-size:11px;letter-spacing:2px;color:${C.gold}">SINCE 1960 · KOCHI</span></td></tr>
<tr><td style="padding:26px 28px 8px">
<table role="presentation" width="100%">
<tr><td style="padding:0 0 10px;font-family:Georgia,serif;font-size:24px;color:${C.forest}">${heading}</td></tr>
<tr><td style="padding:0 0 18px;font-size:15px;line-height:23px;color:${C.ink}">${intro}</td></tr>
${extra}
${button ? `<tr><td style="padding:0 0 24px"><a href="${button.href}" style="display:inline-block;background:${C.forest};color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:12px 22px;border-radius:999px">${button.label}</a></td></tr>` : ""}
<tr><td style="padding:0 0 6px;font-size:12px;letter-spacing:1px;color:${C.muted}">ORDER #${o.number}</td></tr>
<tr><td><table role="presentation" width="100%">${items}</table></td></tr>
<tr><td style="padding:8px 0 0"><table role="presentation" width="100%">
${row("Subtotal", inr(o.subtotal))}${row("Delivery", o.shipping ? inr(o.shipping) : "Free")}${o.codCharge ? row("COD charge", inr(o.codCharge)) : ""}${row(`Total (${paidLabel})`, inr(o.total), true)}
</table></td></tr>
<tr><td style="padding:18px 0 22px;font-size:14px;line-height:21px;color:${C.muted}"><b style="color:${C.ink}">Delivering to</b><br>${esc(o.customerName)}<br>${address}</td></tr>
</table></td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid ${C.line};font-size:12px;line-height:19px;color:${C.muted}">Questions? Reply to this email${contact ? `, or contact us: ${contact}` : "."}<br><a href="${SITE()}/track" style="color:${C.sage}">Track your order</a> · <a href="${SITE()}" style="color:${C.sage}">${SITE().replace(/^https?:\/\//, "")}</a></td></tr>
</table></td></tr></table></body></html>`;

    const text = [
      heading.replace(/<[^>]+>/g, ""),
      intro.replace(/<[^>]+>/g, ""),
      o.awb && kind === "shipped" ? `Courier: ${o.courierName ?? ""}  AWB: ${o.awb}  Track: ${trackingUrl(o.awb)}` : "",
      "",
      `Order #${o.number}`,
      ...o.items.map((i) => `- ${i.productName} · ${i.variantLabel} × ${i.qty}  ${inr(i.price * i.qty)}`),
      `Total (${paidLabel}): ${inr(o.total)}`,
      "",
      `View your order: ${orderUrl}`,
    ]
      .filter((l) => l !== undefined)
      .join("\n");

    return { to: o.email, subject, html, text };
  }
}
