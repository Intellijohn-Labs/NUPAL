import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireArea } from "@/lib/auth";
import { db } from "@/lib/db";
import { inr } from "@/lib/format";
import { PageHeader, Pill } from "@/components/admin/PageHeader";

type SP = Promise<{ view?: string }>;
const TONE = { PAID: "green", PENDING: "amber", FAILED: "red", REFUNDED: "grey" } as const;
const LABEL = { PAID: "Paid", PENDING: "Not completed", FAILED: "Failed", REFUNDED: "Refunded" } as const;
const VIEWS = [
  ["paid", "Paid"],
  ["unpaid", "Not completed / failed"],
  ["all", "All"],
] as const;

export default async function ServicePaymentsPage({ searchParams }: { searchParams: SP }) {
  await requireArea("orders");
  const { view = "paid" } = await searchParams;
  const where: Prisma.ServicePaymentWhereInput = view === "paid" ? { paymentStatus: "PAID" } : view === "unpaid" ? { paymentStatus: { in: ["PENDING", "FAILED"] } } : {};
  const [rows, month] = await Promise.all([
    db.servicePayment.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
    db.servicePayment.aggregate({
      where: { paymentStatus: "PAID", createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
      _sum: { amount: true },
      _count: true,
    }),
  ]);
  const fmt = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

  return (
    <div>
      <PageHeader title="Service payments" subtitle={`Payments made on the website's "Pay for services" page. This month: ${inr(month._sum.amount ?? 0)} from ${month._count} payment${month._count === 1 ? "" : "s"}.`}>
        <Link href="/pay-for-services" target="_blank" className="text-sm font-semibold text-[#1f5c3d] hover:underline">Open the page ↗</Link>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map(([v, l]) => (
          <Link key={v} href={`/admin/service-payments?view=${v}`} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${view === v ? "bg-[#1f3d2b] text-white" : "bg-white text-[#15241b] hover:bg-[#e6ede8]"}`}>
            {l}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-[#56685d]">No payments here yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#e3e8e0] text-xs uppercase tracking-wide text-[#56685d]">
              <tr>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Payment for</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ee]">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3 font-semibold">S-{r.number}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#56685d]">{fmt(r.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.name}</div>
                    <a href={`tel:+91${r.phone}`} className="block text-[#56685d] hover:underline">{r.phone}</a>
                    <a href={`mailto:${r.email}`} className="block text-[#56685d] hover:underline">{r.email}</a>
                  </td>
                  <td className="px-4 py-3">
                    {r.purpose}
                    {r.reference && <div className="text-[#56685d]">Ref: {r.reference}</div>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{inr(r.amount)}</td>
                  <td className="px-4 py-3">
                    <Pill tone={TONE[r.paymentStatus]}>{LABEL[r.paymentStatus]}</Pill>
                    {r.paymentRef && <div className="mt-1 text-xs text-[#56685d]">PayU {r.paymentRef}{r.paymentMode ? ` · ${r.paymentMode}` : ""}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
