"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "a-btn", pendingText = "Saving…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}

/**
 * In-page confirmation shown as a toast at the bottom of the screen (instead of the browser's pop-up).
 * Escape or "No, go back" closes it; the confirm button gets focus so Enter confirms.
 */
export function ConfirmToast({
  message,
  confirmLabel,
  danger = true,
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel: React.ReactNode;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    yes.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex justify-center p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div
        role="alertdialog"
        aria-modal="false"
        aria-labelledby="confirm-toast-msg"
        className="toast-in pointer-events-auto flex w-full max-w-[520px] flex-col gap-3 rounded-2xl border border-[#e3e8e0] bg-white p-4 shadow-[0_18px_50px_-12px_rgba(16,40,26,.45)] sm:flex-row sm:items-center"
      >
        <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${danger ? "bg-[#fbe6e0] text-[#a3361f]" : "bg-[#e4f1e7] text-[#2e6b47]"}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 8v5M12 16.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" /></svg>
        </span>
        <p id="confirm-toast-msg" className="flex-1 text-[15px] font-medium text-[#15241b]">{message}</p>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="a-btn-ghost" onClick={onCancel}>No, go back</button>
          <button ref={yes} type="button" className={danger ? "a-btn-danger" : "a-btn"} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A submit button that asks first, with an in-page toast, then submits its form. */
export function ConfirmButton({ children, message, className = "a-btn-danger" }: { children: React.ReactNode; message: string; className?: string }) {
  const [asking, setAsking] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  return (
    <>
      <button
        ref={btn}
        type="submit"
        className={className}
        onClick={(e) => {
          if (confirmed.current) {
            confirmed.current = false; // let this submit through
            return;
          }
          e.preventDefault();
          setAsking(true);
        }}
      >
        {children}
      </button>
      {asking && (
        <ConfirmToast
          message={message}
          confirmLabel={children}
          danger={className.includes("danger")}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            confirmed.current = true;
            btn.current?.form?.requestSubmit(btn.current);
          }}
        />
      )}
    </>
  );
}
