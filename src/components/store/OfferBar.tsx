"use client";

import { useEffect, useState } from "react";

/**
 * Announcement bar at the top of every page (client corrections, Dec 2026): 12 px, centred.
 * Wide screens show all messages in one line, separated by thin bars; phones show one message at a time,
 * changing every 4 seconds (it stays on the first one with reduced motion).
 * Messages: Admin → Store settings → Offer bar (one per line).
 */
export function OfferBar({ messages }: { messages: string[] }) {
  const list = messages.map((m) => m.trim()).filter(Boolean);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (list.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % list.length), 4000);
    return () => clearInterval(t);
  }, [list.length]);
  if (!list.length) return null;

  return (
    <div role="region" aria-label="Offers" className="relative flex h-9 items-center justify-center overflow-hidden bg-forest px-3 text-center text-[12px] text-cream">
      {/* wide screens: every message, one line */}
      <p className="hidden items-center whitespace-nowrap md:flex">
        {list.map((m, k) => (
          <span key={k} className="flex items-center">
            {k > 0 && <span aria-hidden="true" className="mx-4 h-3 w-px bg-cream/40" />}
            {m}
          </span>
        ))}
      </p>
      {/* phones: one at a time */}
      <p className="md:hidden" aria-live="off">
        <span key={i} className="fade-in block truncate">{list[i % list.length]}</span>
      </p>
    </div>
  );
}
