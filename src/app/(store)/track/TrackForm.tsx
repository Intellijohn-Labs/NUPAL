"use client";

import { startTransition, useActionState } from "react";
import { trackOrder, type TrackResult } from "./actions";
import { CancelOrder } from "@/components/store/CancelOrder";

const STEPS = [
  ["NEW", "Order placed"],
  ["CONFIRMED", "Packed"],
  ["SHIPPED", "Shipped"],
  ["DELIVERED", "Delivered"],
] as const;

export function TrackForm() {
  const [r, action, pending] = useActionState<TrackResult, FormData>(trackOrder, null);
  const at = r?.ok ? STEPS.findIndex(([s]) => s === r.status) : -1;

  return (
    <div className="flex flex-col gap-6">
      <form
        // submit through onSubmit so React doesn't clear the fields after each lookup
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
        className="flex flex-col gap-3 rounded-3xl bg-white p-5 sm:flex-row sm:items-end sm:p-6">
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
          Order number
          <input name="number" inputMode="numeric" required placeholder="e.g. 12" className="h-12 rounded-xl border border-line px-4 text-base" />
        </label>
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
          Phone number
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="10-digit mobile" className="h-12 rounded-xl border border-line px-4 text-base" />
        </label>
        <button className="btn-primary h-12" disabled={pending}>{pending ? "Checking…" : "Track"}</button>
      </form>

      {r && !r.ok && <p role="alert" className="rounded-xl bg-[#fbe6e0] px-4 py-3 text-[#a3361f]">{r.error}</p>}

      {r?.ok && (
        <section aria-live="polite" className="flex flex-col gap-5 rounded-3xl bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-sans text-xl font-semibold">Order #{r.number}</h2>
            <span className="text-sm text-muted">Placed {r.placed}</span>
          </div>

          {r.status === "CANCELLED" ? (
            <p className="rounded-xl bg-[#fbe6e0] px-4 py-3 font-semibold text-[#a3361f]">This order was cancelled.{r.refunded ? ` Your refund of ₹${r.total} has started (5–7 working days).` : ""}</p>
          ) : (
            <ol className="grid grid-cols-4 gap-2">
              {STEPS.map(([s, label], i) => (
                <li key={s} className="flex flex-col items-center gap-2 text-center text-[13px] sm:text-sm">
                  <span className={`h-2 w-full rounded-full ${i <= at ? "bg-sage" : "bg-line"}`} />
                  <span className={i <= at ? "font-semibold text-ink" : "text-muted"}>{label}</span>
                </li>
              ))}
            </ol>
          )}

          {r.awb && (
            <div className="rounded-2xl bg-cream p-4 text-sm leading-6">
              <p>Courier: <span className="font-semibold">{r.courier ?? "—"}</span></p>
              <p>Tracking number: <span className="font-semibold">{r.awb}</span></p>
              {r.courierStatus && <p>Latest: <span className="font-semibold">{r.courierStatus.toLowerCase()}</span></p>}
              {r.trackUrl && <a href={r.trackUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-sage underline">See full tracking</a>}
            </div>
          )}

          {r.events.length > 0 && (
            <ol className="flex flex-col gap-3 border-l-2 border-line pl-4">
              {r.events.slice(0, 10).map((e, i) => (
                <li key={i} className="text-sm">
                  <span className="font-semibold">{e.activity}</span>
                  <span className="block text-muted">{[e.location, e.date].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ol>
          )}

          <ul className="flex flex-col gap-1 border-t border-line pt-4 text-sm text-muted">
            {r.items.map((i) => <li key={i}>{i}</li>)}
          </ul>
          {r.canCancel && (
            <CancelOrder key={r.number} number={r.number} phone={r.phone} refundNote={r.paidOnline ? `₹${r.total} will be refunded to your original payment method through PayU.` : undefined} />
          )}
        </section>
      )}
    </div>
  );
}
