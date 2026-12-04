import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { settleServicePayu } from "@/lib/payu-services";

export const metadata: Metadata = { title: "Payment receipt", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ServiceReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let p = await db.servicePayment.findUnique({ where: { id } });
  if (!p) notFound();
  if (p.paymentStatus === "PENDING") {
    // the webhook may not have arrived yet: ask PayU directly
    await settleServicePayu({ txnid: p.payuTxnId });
    p = (await db.servicePayment.findUnique({ where: { id } }))!;
  }
  const paid = p.paymentStatus === "PAID";
  const failed = p.paymentStatus === "FAILED";
  const when = p.updatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
  const rows: [string, string][] = [
    ["Receipt no.", `S-${p.number}`],
    ["Name", p.name],
    ["Paid for", p.purpose],
    ...(p.reference ? ([["Reference", p.reference]] as [string, string][]) : []),
    ["Amount", inr(p.amount)],
    ...(paid ? ([["Paid on", when], ["Payment mode", p.paymentMode ?? "Online"], ["PayU payment ID", p.paymentRef ?? "–"]] as [string, string][]) : []),
  ];

  return (
    <div className="container-x flex max-w-[640px] flex-col gap-6 py-12 sm:py-16">
      <div className="text-center">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-3xl ${paid ? "bg-[#e3f0dc] text-forest" : failed ? "bg-[#fbe6e0] text-[#a3361f]" : "bg-[#f6ecd3] text-[#8a6d2f]"}`} aria-hidden="true">
          {paid ? "✓" : failed ? "!" : "…"}
        </span>
        <h1 className="mt-4 text-3xl sm:text-4xl">{paid ? "Payment received" : failed ? "Payment not completed" : "Confirming your payment"}</h1>
        <p className="mt-2 text-lg text-muted">
          {paid
            ? `Thank you, ${p.name.split(/\s+/)[0]}. A receipt has been sent to ${p.email}.`
            : failed
              ? "No money was taken. You can try again."
              : "PayU hasn't confirmed this payment yet. If money was taken it will show here shortly; refresh this page in a minute."}
        </p>
      </div>
      <dl className="divide-y divide-line rounded-3xl bg-white px-5 sm:px-7">
        {rows.map(([l, v]) => (
          <div key={l} className="flex justify-between gap-4 py-3 text-[15px]">
            <dt className="text-muted">{l}</dt>
            <dd className="text-right font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-center gap-3">
        {failed && <Link href="/pay-for-services" className="btn-primary">Try again</Link>}
        <Link href="/" className="btn-outline">Back to home</Link>
      </div>
    </div>
  );
}
