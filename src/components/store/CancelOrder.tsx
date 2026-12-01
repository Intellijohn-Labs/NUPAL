"use client";

import { startTransition, useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { cancelMyOrder, type CancelState } from "@/app/(store)/order/actions";

/**
 * "Cancel order" for customers. With `phone` (the track page already checked it) it only asks to confirm;
 * otherwise it asks for the order's phone number first.
 */
export function CancelOrder({ number, phone, refundNote }: { number: number; phone?: string; refundNote?: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<CancelState, FormData>(cancelMyOrder, null);
  const router = useRouter();

  if (state?.ok) {
    return <p role="status" className="rounded-xl bg-[#e6f3ea] px-4 py-3 text-left text-[#1f5c36]">{state.message}</p>;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-[#a3361f] underline underline-offset-4">
        Cancel this order
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => {
          await action(data);
          router.refresh();
        });
      }}
      className="flex w-full flex-col gap-3 rounded-2xl border border-[#f0c9bd] bg-[#fdf3ef] p-4 text-left"
    >
      <p className="font-semibold">Cancel order #{number}?</p>
      {refundNote && <p className="text-sm text-muted">{refundNote}</p>}
      <input type="hidden" name="number" value={number} />
      {phone ? (
        <input type="hidden" name="phone" value={phone} />
      ) : (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Phone number used for this order
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="10-digit mobile" className="h-12 rounded-xl border border-line bg-white px-4 text-base" />
        </label>
      )}
      {state && !state.ok && <p role="alert" className="text-sm text-[#a3361f]">{state.message}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary bg-[#a3361f]" disabled={pending}>{pending ? "Cancelling…" : "Yes, cancel order"}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-outline">Keep my order</button>
      </div>
    </form>
  );
}
