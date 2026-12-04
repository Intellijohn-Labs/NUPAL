import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { payuResponseValid, payuVerify } from "@/lib/payu";
import { sendMail } from "@/lib/mailer";
import { getSettings } from "@/lib/settings";

/** PayU transaction ids for "Pay for services" start with this (orders "NP", consultations "NB"). */
export const SERVICE_TXN_PREFIX = "NS";
export const isServiceTxn = (txnid?: string) => Boolean(txnid?.startsWith(SERVICE_TXN_PREFIX));

/**
 * Applies a PayU result to a service payment (return page and webhook; safe to run twice).
 * Paid only when PayU's verify API confirms the full amount; then the customer gets a receipt and the team a copy.
 */
export async function settleServicePayu(fields: Record<string, string>): Promise<{ id: string; paid: boolean } | null> {
  if (fields.hash && !payuResponseValid(fields)) console.warn(`[payu] hash mismatch for service txnid ${fields.txnid}; confirming with verify API`);
  if (!fields.txnid) return null;
  const p = await db.servicePayment.findUnique({ where: { payuTxnId: fields.txnid } });
  if (!p) return null;
  if (p.paymentStatus === "PAID") return { id: p.id, paid: true };

  const v = await payuVerify(fields.txnid);
  if (v?.status === "success" && Math.round(v.amount) === p.amount) {
    const n = await db.servicePayment.updateMany({
      where: { id: p.id, paymentStatus: { not: "PAID" } },
      data: { paymentStatus: "PAID", paymentRef: v.mihpayid ?? fields.mihpayid ?? null, paymentMode: v.mode ?? fields.mode ?? null },
    });
    if (n.count > 0) after(() => sendServiceReceipt(p.id));
    return { id: p.id, paid: true };
  }

  const failed = v ? v.status === "failure" || v.status === "failed" || v.status === "cancel" : false;
  if (failed && p.paymentStatus === "PENDING") await db.servicePayment.updateMany({ where: { id: p.id, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED" } });
  return { id: p.id, paid: false };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const C = { forest: "#174D36", gold: "#A9852F", ink: "#1D2A22", muted: "#5C6B61", line: "#E3E8E0", cream: "#F6F4EC" };

/** Receipt to the customer, copy to the store's mailbox. Never throws. */
export async function sendServiceReceipt(id: string) {
  try {
    const [p, s] = await Promise.all([db.servicePayment.findUnique({ where: { id } }), getSettings()]);
    if (!p || p.paymentStatus !== "PAID") return;
    const when = p.updatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
    const rows: [string, string][] = [
      ["Receipt no.", `S-${p.number}`],
      ["Paid for", p.purpose],
      ...(p.reference ? ([["Reference", p.reference]] as [string, string][]) : []),
      ["Amount", inr(p.amount)],
      ["Paid on", when],
      ["Payment mode", p.paymentMode ?? "Online"],
      ["PayU payment ID", p.paymentRef ?? "–"],
    ];
    const table = rows
      .map(([l, v]) => `<tr><td style="padding:6px 0;font-size:14px;color:${C.muted}">${l}</td><td align="right" style="padding:6px 0;font-size:14px;color:${C.ink}">${esc(v)}</td></tr>`)
      .join("");
    const contact = [s.phone && `Phone ${esc(s.phone.split(",")[0].trim())}`, s.email && esc(s.email)].filter(Boolean).join(" · ");
    const html = `<!doctype html><html><body style="margin:0;padding:0;background:${C.cream}">
<table role="presentation" width="100%" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:22px 28px;border-bottom:1px solid ${C.line}"><span style="font-family:Georgia,serif;font-size:22px;color:${C.forest}">Nupal Ayurveda</span><br><span style="font-size:11px;letter-spacing:2px;color:${C.gold}">SINCE 1960 · KOCHI</span></td></tr>
<tr><td style="padding:26px 28px 22px">
<div style="font-family:Georgia,serif;font-size:24px;color:${C.forest};padding-bottom:10px">Payment received</div>
<div style="font-size:15px;line-height:23px;color:${C.ink};padding-bottom:16px">Dear ${esc(p.name.split(/\s+/)[0])}, thank you. We have received your payment of <b>${inr(p.amount)}</b>.</div>
<table role="presentation" width="100%" style="border-top:1px solid ${C.line}">${table}</table>
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid ${C.line};font-size:12px;line-height:19px;color:${C.muted}">Questions? Reply to this email${contact ? `, or contact us: ${contact}` : "."}</td></tr>
</table></td></tr></table></body></html>`;
    const text = [`Payment received – ${inr(p.amount)}`, "", ...rows.map(([l, v]) => `${l}: ${v}`)].join("\n");
    const subject = `Payment received – ${inr(p.amount)} (receipt S-${p.number})`;
    await sendMail({ to: p.email, subject, html, text });
    const team = s.email || process.env.SMTP_USER;
    if (team) await sendMail({ to: team, subject: `[Pay for services] ${inr(p.amount)} from ${p.name}`, html, text: `${text}\n\nName: ${p.name}\nPhone: ${p.phone}\nEmail: ${p.email}` });
  } catch (e) {
    console.error(`[mail] service receipt ${id}: ${(e as Error).message}`);
  }
}
