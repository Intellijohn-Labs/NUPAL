"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const MIN_SHOW = 450; // ms: long enough to look smooth, short enough not to slow anyone down
const RETRY_AFTER = 4000; // the page's answer got lost on a weak connection: open it the normal browser way
const MAX_SHOW = 15000; // never stay up if a page somehow doesn't arrive

/**
 * Full-page preloader for the store: the Nupal logo breathing over a soft ivory screen, with a sliding
 * gold-green line. Shown while the site first loads and on every click to another page (and back/forward),
 * then fades away once the new page is on screen.
 */
export function Preloader() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [shown, setShown] = useState(true); // covers the first load too
  const since = useRef(0);
  const loading = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const current = useRef(""); // the page now on screen

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const show = (target: string) => {
    window.removeEventListener("load", hide); // clicked before the first page finished loading
    clear(); // a newer click replaces the one we were waiting for
    loading.current = true;
    since.current = Date.now();
    setShown(true);
    // Clicking again would only wait for the same lost request, so load the page afresh instead.
    timers.current.push(setTimeout(() => (target === location.href ? location.reload() : location.assign(target)), RETRY_AFTER));
    timers.current.push(setTimeout(hide, MAX_SHOW));
  };

  function hide() {
    if (!loading.current) return;
    clear();
    const wait = Math.max(0, MIN_SHOW - (Date.now() - since.current));
    timers.current.push(
      setTimeout(() => {
        loading.current = false;
        setShown(false);
      }, wait),
    );
  }

  // first load: hide once the page (images included) is ready
  useEffect(() => {
    document.documentElement.classList.add("js-ready"); // turns off the CSS no-JavaScript fallback
    since.current = Date.now();
    if (document.readyState === "complete") hide();
    else window.addEventListener("load", hide, { once: true });
    timers.current.push(setTimeout(hide, 2500)); // slow images shouldn't keep the page covered
    return () => window.removeEventListener("load", hide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a new page is on screen
  useEffect(() => {
    current.current = location.pathname + location.search;
    hide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  // start on clicks to another page of this site, and on back/forward
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = (e.target as Element | null)?.closest?.("a, button");
      if (el?.tagName !== "A") return; // also a button inside a link, like the photo dots on a product card
      const a = el as HTMLAnchorElement;
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return; // WhatsApp, PayU, sign-in…
      if (/\.\w{2,5}$/.test(url.pathname)) return; // a file, like a PDF
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / #section
      show(url.href);
    };
    const onPop = () => {
      if (location.pathname + location.search !== current.current) show(location.href);
    };
    // the browser brought this page back just as it was left, loader included
    const onRestore = (e: PageTransitionEvent) => e.persisted && hide();
    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", onRestore);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pageshow", onRestore);
      clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!shown}
      className={`nupal-preloader fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[radial-gradient(60%_50%_at_50%_45%,#FFFFFF_0%,#FAF9F4_55%,#F4EBD2_100%)] transition-[opacity,visibility] duration-300 ease-out ${shown ? "visible opacity-100" : "pointer-events-none invisible opacity-0"}`}
    >
      <span className="sr-only">{shown ? "Loading…" : ""}</span>
      <div className="relative grid place-items-center">
        {/* soft rings behind the logo */}
        <span aria-hidden="true" className="nupal-preloader-ring absolute h-44 w-44 rounded-full border border-[#84B641]/40 sm:h-52 sm:w-52" />
        <span aria-hidden="true" className="nupal-preloader-ring absolute h-44 w-44 rounded-full border border-[#E7C88F]/50 [animation-delay:.9s] sm:h-52 sm:w-52" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/nupal-logo.svg" alt="" width={168} height={73} className="nupal-preloader-logo relative h-auto w-[150px] sm:w-[168px]" />
      </div>
      <p aria-hidden="true" className="mt-9 text-[11px] font-medium uppercase tracking-[.32em] text-[#8a6d2f]">Since 1960</p>
      <div aria-hidden="true" className="mt-4 h-[3px] w-40 overflow-hidden rounded-full bg-[#174D36]/10">
        <span className="nupal-preloader-line block h-full w-1/3 rounded-full bg-[linear-gradient(90deg,#397C42,#84B641,#E7C88F)]" />
      </div>
    </div>
  );
}
