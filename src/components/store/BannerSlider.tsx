"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductArt } from "./ProductArt";

export type BannerData = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageDesktop: string | null;
  imageMobile: string | null;
  theme: string;
};

export type HeroProduct = { name: string; type: string; image: string | null };

/**
 * Hero banner, following the team's homepage direction (section 02):
 * full first screen, writing directly on a warm artwork, packs on a podium with a few herbs,
 * Shop button + Consult Our Doctor, three points (title + small line) and a Scroll cue.
 * Phones: artwork in the top half, centred writing and full-width buttons below.
 *
 * Background per banner (admin → Banners → Background colour):
 * green = warm sand (the team's design, default), cream = ivory, brown = pale green.
 */
const BACKGROUNDS: Record<string, string> = {
  green: "linear-gradient(180deg,#F6E9CC 0%,#F1DDB3 55%,#EBCF9C 100%)",
  cream: "linear-gradient(180deg,#FCF8EC 0%,#F4EBD2 100%)",
  brown: "linear-gradient(180deg,#EEF5EA 0%,#DCEBD5 100%)",
};

/** Phones: colour of the text panel under a banner photo (same "Background colour" setting). */
const PANELS: Record<string, string> = {
  green: "#143F2C", // forest green
  cream: "#3B2616", // dark wood brown
  brown: "#4A1012", // deep maroon
};


/** Old animated stage: DNA gently swaying behind floating packs, leaves and two floating chips. */
const STAGE: Record<string, { disc: string; inner: string; leaf: [string, string, string] }> = {
  green: { disc: "radial-gradient(circle at 50% 45%, #FBF3E1, #F3E2BE 60%, transparent 61%)", inner: "#E9D3A6", leaf: ["#3E7348", "#4F8A5B", "#2F6B45"] },
  cream: { disc: "radial-gradient(circle at 50% 45%, #FFFFFF, #F4EBD2 60%, transparent 61%)", inner: "#EADFC2", leaf: ["#3E7348", "#72BF44", "#567459"] },
  brown: { disc: "radial-gradient(circle at 50% 45%, #F7FBF4, #DCEBD5 60%, transparent 61%)", inner: "#C9DDBF", leaf: ["#3E7348", "#4F8A5B", "#2F6B45"] },
};

function StageProduct({ p, className, size }: { p: HeroProduct | undefined; className: string; size: number }) {
  if (!p) return null;
  return (
    <div className={className}>
      {p.image ? (
        <div className="relative aspect-[3/4] w-full">
          <Image src={p.image} alt="" fill sizes="240px" className="object-contain" style={{ filter: "drop-shadow(0 18px 22px rgba(0,0,0,.25))" }} />
        </div>
      ) : (
        <div className="[&>svg]:h-auto [&>svg]:w-full">
          <ProductArt name={p.name} type={p.type} size={size} />
        </div>
      )}
    </div>
  );
}

function Stage({ products, theme }: { products: HeroProduct[]; theme: string }) {
  const t = STAGE[theme] ?? STAGE.green;
  const [main, left, right] = products;
  return (
    <div aria-hidden="true" className="hero-in relative mx-auto aspect-square w-full max-w-[240px] sm:max-w-[320px] md:max-w-[480px]" style={{ animationDelay: ".15s" }}>
      <div className="absolute inset-0 rounded-full border border-dashed border-[#C9A45C]/60" />
      <div className="absolute inset-[6%] rounded-full" style={{ background: t.disc }} />
      <div className="absolute inset-[8%] rounded-full opacity-40" style={{ background: t.inner }} />
      {/* NUPAL’s DNA illustration, gently swaying behind the products */}
      <div className="dna-spin absolute -inset-x-[6%] -inset-y-[4%] bg-contain bg-center bg-no-repeat opacity-30" style={{ backgroundImage: "url(/brand/dna-helix.png)" }} />
      <svg viewBox="0 0 400 400" className="hero-sway absolute inset-0">
        <path d="M40 330c20-90 100-140 190-120-35 80-110 125-190 120z" fill={t.leaf[0]} />
        <path d="M370 320c-30-80-100-120-180-100 40 70 110 110 180 100z" fill={t.leaf[1]} />
        <path d="M60 120c40-60 120-70 170-30-40 45-120 60-170 30z" fill={t.leaf[2]} opacity=".8" />
      </svg>
      {left && <StageProduct p={left} size={92} className="absolute bottom-[16%] left-[10%] w-[24%]" />}
      {right && <StageProduct p={right} size={92} className="absolute bottom-[16%] right-[8%] w-[24%]" />}
      <div className={`absolute left-1/2 -translate-x-1/2 ${left || right ? "top-[14%] w-[40%]" : "top-1/2 w-[46%] -translate-y-1/2"}`}>
        <StageProduct p={main} size={160} className="hero-float" />
      </div>
      <span className="hero-float absolute left-[2%] top-[14%] rounded-2xl border border-[#174D36]/15 bg-white/70 px-3.5 py-2 text-[13px] text-[#174D36] backdrop-blur max-sm:px-2.5 max-sm:py-1 max-sm:text-[11px]" style={{ animationDuration: "7s" }}>
        100% Ayurvedic
      </span>
      <span className="hero-float absolute right-0 top-[30%] rounded-2xl border border-[#174D36]/15 bg-white/70 px-3.5 py-2 text-[13px] text-[#174D36] backdrop-blur max-sm:px-2.5 max-sm:py-1 max-sm:text-[11px]" style={{ animationDuration: "7s", animationDelay: "-3s" }}>
        Expert-guided
      </span>
    </div>
  );
}

/**
 * Phones: font size (in vw) that lets a line of `chars` characters fit on one row of the phone banner,
 * capped at `max`. `k` ≈ usable width ÷ average character width for that font and letter-spacing.
 */
function phoneFit(chars: number, max: number, k: number) {
  return Math.min(max, k / Math.max(chars, 1)).toFixed(2);
}

/**
 * Banner points (Admin → Store settings → hero points), one per line as "Title — supporting line"
 * (":" or "|" also work), e.g. "Since 1960 — Six decades of Ayurvedic care". Client corrections, Dec 2026:
 * a short title with one small line under it, no icons; one row with thin dividers on wide screens, stacked on phones.
 */
type Point = { title: string; line: string };
function toPoints(trust: string[]): Point[] {
  return trust
    .map((t) => {
      const m = t.match(/^(.*?)\s*(?:—|–|\||:)\s+(.*)$/);
      return m ? { title: m[1].trim(), line: m[2].trim() } : { title: t.trim(), line: "" };
    })
    .filter((p) => p.title)
    .slice(0, 3);
}

/** Phones: the points stacked, title left, line right, 12 px apart. */
function PointsStacked({ points, dark }: { points: Point[]; dark: boolean }) {
  return (
    <dl className={`mx-auto grid w-full max-w-[420px] grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-left ${dark ? "text-white" : "text-[#174D36]"}`}>
      {points.map((p) => (
        <div key={p.title} className="contents">
          <dt className="text-[13px] font-semibold">{p.title}</dt>
          <dd className={`self-center text-[12px] ${dark ? "text-white/75" : "text-[#5e6862]"}`}>{p.line}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Wide screens: one row, thin dividers, title over a small grey line. */
function PointsRow({ points, dark, className = "" }: { points: Point[]; dark: boolean; className?: string }) {
  return (
    <ul className={`flex ${className}`}>
      {points.map((p, k) => (
        <li key={p.title} className={`px-5 first:pl-0 last:pr-0 ${k > 0 ? (dark ? "border-l border-white/25" : "border-l border-[#174D36]/15") : ""}`}>
          <p className={`whitespace-nowrap text-sm font-semibold ${dark ? "text-white [text-shadow:0_1px_3px_rgba(0,0,0,.6)]" : "text-[#174D36]"}`}>{p.title}</p>
          {p.line && <p className={`mt-0.5 whitespace-nowrap text-xs ${dark ? "text-white/80 [text-shadow:0_1px_3px_rgba(0,0,0,.6)]" : "text-[#5e6862]"}`}>{p.line}</p>}
        </li>
      ))}
    </ul>
  );
}

export function BannerSlider({ banners, products = [], trust = [] }: { banners: BannerData[]; products?: HeroProduct[]; trust?: string[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = banners.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 7000);
    return () => clearInterval(t);
  }, [n, paused]);

  if (!n) return null;
  const b = banners[i];
  const lines = b.title.split(/\r?\n/).filter(Boolean);
  const head = lines.length > 1 ? lines.slice(0, -1) : lines;
  const last = lines.length > 1 ? lines[lines.length - 1] : null;
  const go = (d: number) => setI((x) => (x + d + n) % n);
  const points = toPoints(trust);
  const consult = b.ctaHref !== "/consult"; // second button: Consult Our Doctor

  const arrows =
    n > 1 ? (
      <>
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => go(dir)}
            aria-label={dir < 0 ? "Previous banner" : "Next banner"}
            className={`absolute top-1/2 z-10 hidden h-14 w-10 -translate-y-1/2 place-items-center transition-[opacity,transform] wide:grid ${dir < 0 ? "left-2 hover:-translate-x-0.5 lg:left-4" : "right-2 hover:translate-x-0.5 lg:right-4"} ${b.imageDesktop ? "text-white opacity-80 drop-shadow-[0_2px_6px_rgba(0,0,0,.55)] hover:opacity-100" : "text-[#174D36] opacity-70 hover:opacity-100"}`}
          >
            <svg width="22" height="40" viewBox="0 0 22 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={dir < 0 ? "M18 3L4 20l14 17" : "M4 3l14 17L4 37"} />
            </svg>
          </button>
        ))}
      </>
    ) : null;

  const dots =
    n > 1 ? (
      <div className="flex items-center gap-2">
        {banners.map((x, k) => (
          <button key={x.id} type="button" aria-label={`Show banner ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all ${k === i ? `w-6 ${b.imageDesktop ? "bg-[#E7C88F]" : "bg-[#174D36]"}` : `w-2.5 ${b.imageDesktop ? "bg-white/60" : "bg-white"}`}`} />
        ))}
      </div>
    ) : null;

  // Photo banner. The layout follows the screen's shape, so the products in the picture are never covered or cut off:
  //  · phones (narrow, upright): the whole 9:16 phone image, writing in its open top area, button and trust points
  //    over its bottom edge;
  //  · upright tablets ("tall:"): the whole wide image on top, writing on a panel underneath;
  //  · landscape screens ("wide:", tablets on their side, laptops, PCs): the wide image fills the banner, which is as
  //    tall as the picture (2:1) but never taller than the screen, with the writing on its open left side.
  // Without a small line or supporting text (writing already in the picture), the whole banner is one link.
  // Panel and dots colour come from "Background colour".
  if (b.imageDesktop) {
    const hasText = Boolean(b.eyebrow.trim() || b.subtitle.trim());
    const panel = PANELS[b.theme] ?? PANELS.green;
    // landscape: banner height = the picture's shape (half the width), at most the screen under the header (and phone bar below lg)
    const wideHeight = "wide:min-h-[min(50vw,calc(100svh-164px))] wide:lg:min-h-[min(50vw,calc(100svh-112px))]";
    return (
      <section aria-roledescription="carousel" aria-label="Featured" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className="relative overflow-hidden" style={{ background: panel }}>
        {!hasText ? (
          <Link key={b.id} href={b.ctaHref} aria-label={b.ctaLabel || "View offer"} className={`fade-in relative block h-[calc(100svh-100px-64px)] min-h-[520px] tall:aspect-[2/1] tall:h-auto tall:min-h-0 wide:h-auto ${wideHeight}`}>
            {b.imageMobile && <Image src={b.imageMobile} alt="" fill priority className="object-cover tall:hidden wide:hidden" sizes="100vw" />}
            <Image src={b.imageDesktop} alt="" fill priority className={`object-cover ${b.imageMobile ? "hidden tall:block wide:block" : ""}`} sizes="100vw" />
          </Link>
        ) : (
          <div key={b.id} className={`fade-in relative wide:flex ${wideHeight}`}>
            {/* photo: phones show the whole 9:16 phone image; upright tablets the whole wide image; landscape fills the banner */}
            <div className="relative aspect-[9/16] w-full tall:aspect-[2/1] wide:absolute wide:inset-0 wide:aspect-auto">
              {b.imageMobile && <Image src={b.imageMobile} alt="" fill priority className="object-cover tall:hidden wide:hidden" sizes="(max-width: 499px) 100vw, 1px" />}
              <Image src={b.imageDesktop} alt="" fill priority className={`object-cover object-right ${b.imageMobile ? "hidden tall:block wide:block" : ""}`} sizes="100vw" />
              {/* phones: light shade at the top for the writing and at the bottom for the button; the middle stays clear */}
              <div className="absolute inset-x-0 top-0 h-[46%] tall:hidden wide:hidden" style={{ background: "linear-gradient(to bottom, rgba(0,0,0,.45) 0%, rgba(0,0,0,.22) 45%, rgba(0,0,0,0) 100%)" }} />
              <div className="absolute inset-x-0 bottom-0 h-[30%] tall:hidden wide:hidden" style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,.7) 100%)" }} />
              {/* upright tablets: the picture fades into the panel underneath */}
              <div className="absolute inset-x-0 bottom-0 hidden h-[22%] tall:block" style={{ background: `linear-gradient(to bottom, transparent, ${panel})` }} />
              {/* landscape: soft shade on the left so the writing reads clearly */}
              <div className="absolute inset-0 hidden wide:block" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.6) 0%, rgba(0,0,0,.38) 36%, rgba(0,0,0,0) 62%)" }} />
              {/* phones: the writing, centred in the image's open top area.
                  The phone images keep roughly their top 40% free of products, so the three parts (small line,
                  headline, description) are spread over the whole top 41%, whatever the length of the description.
                  Sizes are in vw, like the image, so the layout is the same on every phone; the small line and each
                  headline line are sized to fit on one row (see phoneFit). */}
              <div className="absolute inset-x-0 top-0 flex h-[41%] flex-col items-center justify-between px-[6%] pb-[1%] pt-[8%] text-center text-white tall:hidden wide:hidden">
                {b.eyebrow && (
                  <p className="hero-in flex max-w-full items-center gap-[2.5vw] whitespace-nowrap font-medium uppercase tracking-[.2em] text-[#E7C88F] [text-shadow:0_1px_8px_rgba(0,0,0,.5)]" style={{ fontSize: `max(9px, ${phoneFit(b.eyebrow.trim().length, 3, 80)}vw)` }}>
                    <span aria-hidden="true" className="h-px w-[5vw] shrink-0 bg-gradient-to-r from-transparent to-[#E7C88F]" />
                    <span>{b.eyebrow}</span>
                    <span aria-hidden="true" className="h-px w-[5vw] shrink-0 bg-gradient-to-l from-transparent to-[#E7C88F]" />
                  </p>
                )}
                <h1 className="hero-in leading-[1.1] [text-shadow:0_2px_18px_rgba(0,0,0,.45)] [&>span]:whitespace-nowrap" style={{ animationDelay: ".06s", fontSize: `max(22px, ${phoneFit(Math.max(...lines.map((l) => l.trim().length)), 9.8, 166)}vw)` }}>
                  {head.map((l, k) => <span key={k} className="block">{l} </span>)}
                  {last && <span className="block text-[#E7C88F]">{last}</span>}
                </h1>
                {b.subtitle && (
                  <div className="flex flex-col items-center">
                    <span aria-hidden="true" className="hero-in flex items-center gap-1.5" style={{ animationDelay: ".1s" }}>
                      <span className="h-px w-[8vw] bg-[#E7C88F]/70" />
                      <span className="h-1.5 w-1.5 rotate-45 bg-[#E7C88F]" />
                      <span className="h-px w-[8vw] bg-[#E7C88F]/70" />
                    </span>
                    <p className="hero-in mt-[4.5vw] max-w-[90%] text-[clamp(14px,4.1vw,21px)] leading-[1.55] text-white/95 [text-shadow:0_1px_10px_rgba(0,0,0,.55)]" style={{ animationDelay: ".12s" }}>{b.subtitle}</p>
                  </div>
                )}
              </div>
            </div>
            {/* writing — phones: the button and trust points over the bottom of the image;
                upright tablets: all of it centred on the panel under the image; landscape: all of it on the photo's left */}
            <div className="container-x absolute inset-x-0 bottom-0 flex flex-col items-center pb-[6%] text-center text-white tall:relative tall:pb-8 tall:pt-1 wide:relative wide:w-full wide:items-start wide:justify-center wide:py-12 wide:text-left wide:short:py-6 lg:px-16">
              <div className="flex w-full flex-col items-center tall:max-w-[640px] wide:max-w-[min(760px,58%)] wide:items-start">
                {b.eyebrow && <p className="hero-in hidden text-[13px] font-medium uppercase tracking-[.14em] text-[#E7C88F] [text-shadow:0_1px_3px_rgba(0,0,0,.6),0_2px_14px_rgba(0,0,0,.5)] tall:block wide:block">{b.eyebrow}</p>}
                <h1 className="hero-in mt-3 hidden text-[clamp(30px,5.4vw,52px)] leading-[1.1] [text-shadow:0_2px_4px_rgba(0,0,0,.45),0_4px_28px_rgba(0,0,0,.55)] tall:block wide:block wide:text-[clamp(26px,3.7vw,60px)] [&>span]:whitespace-nowrap" style={{ animationDelay: ".06s" }}>
                  {head.map((l, k) => <span key={k} className="block">{l} </span>)}
                  {last && <span className="block text-[#E7C88F]">{last}</span>}
                </h1>
                {b.subtitle && <p className="hero-in mt-4 hidden max-w-[520px] text-[17px] leading-7 text-white/95 [text-shadow:0_1px_3px_rgba(0,0,0,.6),0_2px_16px_rgba(0,0,0,.55)] tall:block wide:mt-5 wide:block wide:max-w-[480px] wide:text-lg wide:leading-8 wide:short:hidden" style={{ animationDelay: ".12s" }}>{b.subtitle}</p>}
                {b.ctaLabel && (
                  <div className="hero-in flex w-full gap-2.5 tall:mt-7 tall:w-auto tall:gap-3 wide:mt-8 wide:w-auto wide:gap-3 wide:short:mt-5" style={{ animationDelay: ".18s" }}>
                    <Link href={b.ctaHref} className="inline-flex h-[52px] flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-white px-4 text-[15px] font-medium text-[#174D36] transition-colors hover:bg-[#F4EBD2] tall:h-14 tall:flex-none tall:px-10 tall:text-base wide:h-14 wide:flex-none wide:px-10 wide:text-base">
                      {b.ctaLabel}
                    </Link>
                    {consult && (
                      <Link href="/consult" className="inline-flex h-[52px] flex-1 items-center justify-center whitespace-nowrap rounded-lg border-[1.5px] border-white/90 px-4 text-[15px] font-medium text-white transition-colors hover:bg-white/10 tall:h-14 tall:flex-none tall:px-8 tall:text-base wide:h-14 wide:flex-none wide:px-8 wide:text-base">
                        Consult Our Doctor
                      </Link>
                    )}
                  </div>
                )}
                {points.length > 0 && <PointsRow points={points} dark className="hero-in mt-8 hidden tall:flex wide:flex wide:short:mt-5" />}
              </div>
            </div>
          </div>
        )}
        {hasText && points.length > 0 && (
          <div className="container-x pb-1 pt-5 tall:hidden wide:hidden">
            <PointsStacked points={points} dark />
          </div>
        )}
        {arrows}
        {dots && <div className="absolute bottom-5 right-6 z-10 hidden wide:block lg:right-10">{dots}</div>}
        {dots && <div className="flex justify-center pb-4 pt-4 wide:hidden">{dots}</div>}
      </section>
    );
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden text-[#174D36]"
      style={{ background: BACKGROUNDS[b.theme] ?? BACKGROUNDS.green }}
    >
      {/* large leaves at the left edge and behind the podium */}
      <svg viewBox="0 0 200 420" aria-hidden="true" className="pointer-events-none absolute -bottom-6 -left-6 hidden w-[150px] opacity-60 md:block lg:w-[190px]"><path d="M40 420C-10 300 20 120 150 10c40 150 10 330-110 410z" fill="#8FA36A" /><path d="M45 410C70 300 110 160 148 16" stroke="#C9D3A8" strokeWidth="2" fill="none" /></svg>
      <svg viewBox="0 0 200 420" aria-hidden="true" className="pointer-events-none absolute -bottom-10 -left-10 w-[90px] opacity-40 md:hidden"><path d="M40 420C-10 300 20 120 150 10c40 150 10 330-110 410z" fill="#8FA36A" /></svg>
      <svg viewBox="0 0 200 420" aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-10 w-[90px] -scale-x-100 opacity-40 md:hidden"><path d="M40 420C-10 300 20 120 150 10c40 150 10 330-110 410z" fill="#8FA36A" /></svg>

      <div key={b.id} className="fade-in container-x relative grid min-h-[calc(100svh-100px-64px)] content-center items-center gap-4 pb-6 pt-5 text-center md:min-h-[calc(100svh-100px)] lg:min-h-[calc(100svh-112px)] md:grid-cols-[1.1fr_.9fr] md:gap-8 md:pb-24 md:pt-8 md:text-left lg:px-16">
        {/* artwork: top half on phones, right side on desktop */}
        <div className="order-first md:order-last">
          <Stage products={products} theme={b.theme} />
        </div>

        <div className="flex flex-col items-center md:items-start">
          {b.eyebrow && <p className="hero-in text-[11px] font-medium uppercase tracking-[.12em] text-[#397C42] sm:text-[13px]">{b.eyebrow}</p>}
          <h1 className="hero-in mt-2 text-[clamp(32px,4.3vw,66px)] leading-[1.08] md:whitespace-nowrap sm:mt-3" style={{ animationDelay: ".06s" }}>
            {head.map((l, k) => <span key={k} className="block text-[#174D36]">{l} </span>)}
            {last && <span className="block text-[#397C42]">{last}</span>}
          </h1>
          {b.subtitle && (
            <p className="hero-in mt-3 max-w-[480px] text-[14px] leading-6 text-[#343B35] sm:mt-5 sm:text-lg sm:leading-8" style={{ animationDelay: ".12s" }}>{b.subtitle}</p>
          )}
          <div className="hero-in mt-5 flex w-full flex-col gap-3 sm:mt-8 md:w-auto md:flex-row md:gap-4" style={{ animationDelay: ".18s" }}>
            <Link href={b.ctaHref} className="inline-flex h-[52px] w-full items-center justify-center rounded-lg bg-[#174D36] px-10 text-base font-medium text-white transition-colors hover:bg-[#397C42] md:h-14 md:w-auto md:min-w-[170px]">
              {b.ctaLabel}
            </Link>
            {b.ctaHref !== "/consult" && (
              <Link href="/consult" className="inline-flex h-[52px] w-full items-center justify-center rounded-lg border-[1.5px] border-[#174D36] px-9 text-base font-medium text-[#174D36] transition-colors hover:bg-white/50 md:h-14 md:w-auto">
                Consult Our Doctor
              </Link>
            )}
          </div>
          {points.length > 0 && (
            <div className="hero-in mt-6 w-full sm:mt-8" style={{ animationDelay: ".24s" }}>
              <PointsRow points={points} dark={false} className="hidden md:flex" />
              <div className="md:hidden">
                <PointsStacked points={points} dark={false} />
              </div>
            </div>
          )}
        </div>
      </div>

      {arrows}
      {dots && <div className="absolute bottom-6 right-6 z-10 hidden md:block lg:right-10">{dots}</div>}
      <a href="#concerns" aria-label="Scroll to explore" className="absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-0.5 text-[11px] font-medium tracking-[.2em] text-[#174D36] md:flex">
        SCROLL
        <svg viewBox="0 0 20 12" className="scroll-bob h-3 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 2l7 7 7-7" /></svg>
      </a>
    </section>
  );
}
