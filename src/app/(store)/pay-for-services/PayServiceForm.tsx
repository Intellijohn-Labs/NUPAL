"use client";

import { startTransition, useActionState, useEffect } from "react";
import { startServicePayment, type PayServiceResult } from "./actions";

function goToPayu(p: { action: string; fields: Record<string, string> }) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = p.action;
  for (const [k, v] of Object.entries(p.fields)) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  }
  document.body.appendChild(f);
  f.submit();
}

const input = "h-12 rounded-xl border border-line bg-white px-4 text-base";

export function PayServiceForm({ failed }: { failed?: boolean }) {
  const [r, action, pending] = useActionState<PayServiceResult, FormData>(startServicePayment, null);
  useEffect(() => {
    if (r?.ok) goToPayu(r.payu);
  }, [r]);
  const busy = pending || Boolean(r?.ok);

  return (
    <form
      // submit through onSubmit so React doesn't clear the fields when there's an error
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_10px_40px_-20px_rgba(23,77,54,.25)] sm:p-7">
      {failed && <p role="alert" className="rounded-xl bg-[#fbe6e0] px-4 py-3 text-[#a3361f]">Your last payment did not go through. No money was taken; please try again.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
          Full name
          <input name="name" required autoComplete="name" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Mobile number
          <input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} placeholder="10-digit mobile" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Email
          <input name="email" type="email" autoComplete="email" required placeholder="For your receipt" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
          Payment for
          <input name="purpose" required maxLength={200} placeholder="e.g. Medicines ordered by phone, consultation, treatment" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>Invoice / order no. <span className="font-normal text-muted">(optional)</span></span>
          <input name="reference" maxLength={60} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Amount (₹)
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">₹</span>
            <input name="amount" type="number" inputMode="numeric" min={1} max={500000} step={1} required placeholder="0" className={`${input} w-full pl-8`} />
          </div>
        </label>
      </div>
      {r && !r.ok && <p role="alert" className="rounded-xl bg-[#fbe6e0] px-4 py-3 text-[#a3361f]">{r.error}</p>}
      <button className="btn-primary h-12 w-full sm:w-auto sm:self-start sm:px-10" disabled={busy}>
        {busy ? "Taking you to PayU…" : "Pay now"}
      </button>
      <p className="text-xs leading-relaxed text-muted">You&apos;ll pay securely on PayU (UPI, cards, net banking or wallets). A receipt is emailed to you once the payment goes through.</p>
    </form>
  );
}
