import Link from "next/link";
import { waDigits as toWaDigits } from "@/lib/whatsapp";

/**
 * Floating “Chat with us” button (desktop). Client corrections, Dec 2026: the consultation is “Consult Our Doctor”
 * everywhere, and the chat/WhatsApp button is “Chat with us”, so this no longer repeats the Consult link.
 */
export function WhatsAppFloat({ number }: { number: string }) {
  const digits = toWaDigits(number);
  const inner = (
    <>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366]">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.1-.2 0-.4.1-.5l.4-.5.2-.4v-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3a2.6 2.6 0 0 0-.8 2c0 1.2.9 2.4 1 2.6.1.2 1.8 2.7 4.3 3.8 2.1.8 2.5.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
        </svg>
      </span>
      Chat with us
    </>
  );
  const cls =
    "flex items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-5 text-sm font-medium text-[#174D36] shadow-[0_12px_30px_-12px_rgba(0,0,0,.45)] transition-transform hover:-translate-y-0.5";
  return (
    <div className="fixed bottom-6 right-6 z-50 hidden lg:block">
      {digits ? (
        <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp (opens in a new tab)" className={cls}>
          {inner}
        </a>
      ) : (
        <Link href="/contact-us" className={cls}>
          {inner}
        </Link>
      )}
    </div>
  );
}
