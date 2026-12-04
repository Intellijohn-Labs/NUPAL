"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { payuEnabled, payuForm } from "@/lib/payu";
import { SERVICE_TXN_PREFIX } from "@/lib/payu-services";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number."),
  email: z.string().trim().email("Enter a valid email: we send your receipt there."),
  amount: z.coerce.number({ invalid_type_error: "Enter the amount in rupees." }).int("Enter the amount in whole rupees.").min(1, "Enter the amount to pay.").max(500000, "For amounts above ₹5,00,000 please contact us."),
  purpose: z.string().trim().min(3, "Tell us what this payment is for.").max(200),
  reference: z.string().trim().max(60).optional(),
});

export type PayServiceResult = { ok: true; payu: { action: string; fields: Record<string, string> } } | { ok: false; error: string } | null;

export async function startServicePayment(_prev: PayServiceResult, form: FormData): Promise<PayServiceResult> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!payuEnabled()) return { ok: false, error: "Online payment is not available right now. Please call us and we'll help you pay." };
  const d = parsed.data;

  const payuTxnId = `${SERVICE_TXN_PREFIX}${Date.now().toString(36)}${randomBytes(4).toString("hex")}`.toUpperCase();
  const p = await db.servicePayment.create({
    data: { name: d.name, phone: d.phone, email: d.email, amount: d.amount, purpose: d.purpose, reference: d.reference || null, payuTxnId },
  });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const payu = payuForm({
    txnid: payuTxnId,
    amount: d.amount,
    productinfo: `NUPAL service payment S-${p.number}`,
    firstname: d.name.split(/\s+/)[0].slice(0, 60),
    email: d.email,
    phone: d.phone,
    orderId: p.id,
    baseUrl: `${proto}://${host}`,
  });
  return { ok: true, payu };
}
