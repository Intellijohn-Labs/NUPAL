import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import type { PeopleData, TextData } from "@/lib/blocks";
import { Reveal } from "@/components/store/Reveal";
import { CountUp } from "@/components/store/CountUp";
import { HeroArt } from "./HeroArt";
import { ConcernArt } from "./ConcernArt";
import { VideoTestimonials } from "@/components/store/VideoTestimonials";
import { ResultsGallery } from "@/components/store/ResultsGallery";
import { RatingSummary } from "@/components/store/RatingSummary";
import { ReviewCard } from "@/components/store/ReviewCard";
import { StoryForm } from "./StoryForm";
import { waDigits as toWaDigits } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Success Stories – Real People, Real Results",
  description: "Video stories, before-and-after results and reviews from people who use Nupal Ayurveda, for every health concern.",
  alternates: { canonical: "/success-stories" },
};

/*
 * Success Stories (Page Direction v3, Dec 2026): one page for everything customers say about Nupal.
 * Replaces /stories, /reviews and /results (redirects in next.config). Sections: hero · find a story (sticky
 * menu + concern chips that filter videos, results and reviews) · videos · results · reviews · press · share
 * your story · numbers + consultation. Content comes from Video testimonials, Real results, Reviews and the
 * Alopecia page block in admin (patient quotes, Xpress Focus article); the page itself is no longer shown.
 */

type SP = Promise<{ concern?: string; sort?: string; stars?: string }>;

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-[12px] font-semibold uppercase tracking-[.18em] ${light ? "text-[#E7C88F]" : "text-[#397C42]"}`}>{children}</p>;
}
function H2({ id, children, light = false }: { id: string; children: React.ReactNode; light?: boolean }) {
  return <h2 id={id} className={`mt-2 text-[clamp(28px,3.4vw,44px)] font-semibold leading-tight ${light ? "text-white" : "text-[#174D36]"}`}>{children}</h2>;
}

export default async function SuccessStoriesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const sort = sp.sort === "highest" || sp.sort === "lowest" ? sp.sort : "newest";
  const starsN = Number(sp.stars);
  const stars = starsN >= 1 && starsN <= 5 ? starsN : null;

  const [concerns, videosAll, resultsAll, reviewsAll, alopecia, settings, doctorCount, products] = await Promise.all([
    db.concern.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true, icon: true, tagline: true } }),
    db.testimonial.findMany({ where: { active: true }, include: { product: { select: { name: true, slug: true } } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    db.result.findMany({
      where: { status: "PUBLISHED", consent: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      select: { id: true, patientId: true, beforeUrl: true, afterUrl: true, imageUrl: true, concernIds: true },
    }),
    db.review.findMany({
      where: { status: "APPROVED" },
      include: {
        product: { select: { name: true, slug: true, isActive: true, concerns: { select: { concernId: true } } } },
        concern: { select: { id: true, name: true, slug: true, active: true } },
      },
      orderBy: { createdAt: "desc" } satisfies Prisma.ReviewOrderByWithRelationInput,
    }),
    db.page.findUnique({ where: { slug: "alopecia" }, include: { blocks: true } }),
    getSettings(),
    db.doctor.count({ where: { active: true } }),
    db.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const hair = concerns.find((c) => c.slug === "hair-care") ?? null;
  const reviewConcerns = (r: (typeof reviewsAll)[number]) => [...(r.concernId ? [r.concernId] : []), ...(r.product?.concerns.map((c) => c.concernId) ?? [])];
  // patient quotes from the Alopecia page (no star ratings, no dates – they aren't counted in the summary)
  const quotes = ((alopecia?.blocks.find((b) => b.anchor === "testimonials")?.data ?? {}) as PeopleData).people ?? [];
  const article = (alopecia?.blocks.find((b) => b.anchor === "article")?.data ?? {}) as TextData;

  // concerns that have anything to show, with a count
  const counted = concerns
    .map((c) => ({
      ...c,
      count:
        videosAll.filter((v) => v.concernIds.includes(c.id)).length +
        resultsAll.filter((r) => r.concernIds.includes(c.id)).length +
        reviewsAll.filter((r) => reviewConcerns(r).includes(c.id)).length +
        (c.id === hair?.id ? quotes.length : 0),
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
  const active = concerns.find((c) => c.slug === sp.concern) ?? null;
  // chips: concerns with stories first, then the main ones from the design, then the rest (6 at most, one row)
  const FEATURED = ["hair-care", "womens-health", "heart-health", "skin-care", "joint-pain", "digestive-gut-health", "diabetes-care", "liver-health"];
  const uniq = <T extends { id: string }>(list: (T | null | undefined)[]) => list.filter((c, i, a): c is T => !!c && a.findIndex((x) => x?.id === c.id) === i);
  const bySlug = (slug: string) => concerns.find((c) => c.slug === slug);
  const chipList = uniq([...counted, ...FEATURED.map(bySlug), ...concerns]).slice(0, 6);
  if (active && !chipList.some((c) => c.id === active.id)) chipList[5] = active;
  // cards: the chosen concern first, then Hair Care, Women's Health, Heart Health, Skin Care
  const cardList = uniq([active, ...FEATURED.slice(0, 4).map(bySlug), ...chipList]).slice(0, 4);
  const by = (ids: string[]) => !active || ids.includes(active.id);

  const name = (id: string) => concerns.find((c) => c.id === id)?.name;
  const withConcern = (v: (typeof videosAll)[number]) => ({ ...v, concern: v.concernIds.map(name).filter(Boolean)[0] });
  const videosForConcern = videosAll.filter((v) => by(v.concernIds));
  // no videos for the chosen concern yet: show everyone's instead of an empty section
  const videosFallback = !!active && !videosForConcern.length && videosAll.length > 0;
  const videos = (videosFallback ? videosAll : videosForConcern).map(withConcern);
  // same for before-and-after photos and reviews
  const resultsForConcern = resultsAll.filter((r) => by(r.concernIds));
  const resultsFallback = !!active && !resultsForConcern.length && resultsAll.length > 0;
  const results = (resultsFallback ? resultsAll : resultsForConcern).map(({ concernIds, ...r }) => ({ ...r, label: concernIds.map(name).filter(Boolean)[0] }));
  const reviewsMatching = reviewsAll.filter((r) => by(reviewConcerns(r)));
  const reviewsFallback = !!active && !reviewsMatching.length && reviewsAll.length > 0 && !(active.id === hair?.id && quotes.length > 0);
  const reviewsForConcern = reviewsFallback ? reviewsAll : reviewsMatching;
  const reviewSorted = [...reviewsForConcern]
    .filter((r) => !stars || r.rating === stars)
    .sort((a, b) => (sort === "highest" ? b.rating - a.rating : sort === "lowest" ? a.rating - b.rating : 0) || b.createdAt.getTime() - a.createdAt.getTime());
  const showQuotes = !stars && (!active || active.id === hair?.id || reviewsFallback);
  const avg = reviewsForConcern.length ? reviewsForConcern.reduce((s, r) => s + r.rating, 0) / reviewsForConcern.length : 0;

  const qs = (over: Record<string, string | null>) => {
    const cur: Record<string, string | null> = { concern: active?.slug ?? null, sort: sort === "newest" ? null : sort, stars: stars ? String(stars) : null, ...over };
    const q = new URLSearchParams(Object.entries(cur).filter(([, v]) => v) as [string, string][]).toString();
    return `/success-stories${q ? `?${q}` : ""}`;
  };
  const chip = (on: boolean) =>
    `flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-4 text-[13.5px] font-medium transition-colors ${on ? "border-[#174D36] bg-[#174D36] text-white" : "border-[#d9d4c4] bg-white text-[#174D36] hover:border-[#397C42]"}`;
  const MENU: [string, string][] = [["stories", "Stories"], ["results", "Results"], ["reviews", "Reviews"], ["press", "In the press"], ["share", "Share your story"]];
  const wa = toWaDigits(settings.whatsappNumber);

  return (
    <div className="bg-[#FBFAF6]">
      {/* 01 · Hero */}
      <section aria-labelledby="ss-h" className="relative overflow-hidden bg-[#174D36] text-white">
        {/* soft leaves, bottom left */}
        <svg aria-hidden="true" viewBox="0 0 160 170" className="pointer-events-none absolute -bottom-3 left-0 w-[120px] sm:w-[160px]">
          <path d="M10 140C0 80 30 20 100 8c18 50-2 120-90 132z" fill="#2D6E3D" fillOpacity=".9" />
          <path d="M60 172c-6-52 20-104 92-112 10 52-14 104-92 112z" fill="#4E8E3C" fillOpacity=".8" />
          <path d="M40 168L100 6M120 62l18 108" stroke="#A9C79C" strokeOpacity=".55" strokeWidth=".9" />
        </svg>
        <div className="container-x relative grid min-h-[calc(100svh-64px)] items-center gap-10 py-14 lg:min-h-[calc(100svh-112px)] lg:grid-cols-[1.1fr_.9fr]">
          <div className="flex flex-col items-start gap-5">
            <p className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold uppercase tracking-[.14em] text-[#E7C88F]">Success Stories | Real people, real results</p>
            <h1 id="ss-h" className="text-[clamp(44px,6.4vw,84px)] font-semibold leading-[1.02] text-white">
              Real People.
              <br />
              <span className="text-[#E7C88F]">Real Results.</span>
            </h1>
            <p className="max-w-[46ch] text-lg leading-8 text-[#d6e2d6]">Hear from the people who tried Nupal, in their own words.</p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <a href="#stories" className="btn h-12 justify-center bg-[#E7C88F] px-7 text-[#1b1608] hover:bg-[#f0d7a6]">Read Their Stories</a>
              <a href="#share" className="btn h-12 justify-center border border-white/60 px-7 text-white hover:bg-white/10">Share Your Story</a>
            </div>
            <div className="mt-2 flex gap-3">
              <div className="min-w-[128px] rounded-xl bg-[#2A6A4B] px-4 py-3"><p className="font-display text-2xl text-[#E7C88F]">60</p><p className="text-xs text-[#c9d4c8]">years of experience</p></div>
              <div className="min-w-[128px] rounded-xl bg-[#2A6A4B] px-4 py-3"><p className="font-display text-2xl text-[#E7C88F]">100+</p><p className="text-xs text-[#c9d4c8]">formulations</p></div>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* 02 · Sticky section menu + find a story */}
      <nav aria-label="On this page" className="sticky top-16 z-30 border-b border-[#ece7da] bg-[#FBFAF6]/95 backdrop-blur lg:top-[76px]">
        <ul className="no-scrollbar container-x flex gap-6 overflow-x-auto py-3 text-sm font-medium text-[#174D36] sm:justify-center">
          {MENU.map(([id, label]) => (
            <li key={id} className="shrink-0"><a href={`#${id}`} className="inline-block border-b-2 border-transparent py-1 hover:border-[#84B641]">{label}</a></li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="find-h" className="relative overflow-hidden bg-[#F5EFE2] py-14 sm:py-16">
        <svg aria-hidden="true" viewBox="0 0 120 120" className="pointer-events-none absolute -left-4 -top-6 w-24 sm:w-28">
          <path d="M8 112C6 60 40 14 112 8c4 62-36 104-104 104z" fill="#CFE0B8" /><path d="M8 112L112 8" stroke="#fff" strokeOpacity=".6" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 120 120" className="pointer-events-none absolute -bottom-6 -right-4 w-24 rotate-180 sm:w-28">
          <path d="M8 112C6 60 40 14 112 8c4 62-36 104-104 104z" fill="#CFE0B8" /><path d="M8 112L112 8" stroke="#fff" strokeOpacity=".6" />
        </svg>
        <div className="container-x relative max-w-[1120px] text-center">
          <Eyebrow>Find a story like yours</Eyebrow>
          <H2 id="find-h">Every concern has a story</H2>
          <p className="mx-auto mt-3 max-w-[52ch] text-[#4b5a50]">Choose your health concern to read how other patients found relief with Nupal.</p>
          <nav aria-label="Filter stories by health concern" className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
            <Link href={qs({ concern: null }) + "#find-h"} scroll={false} aria-current={!active ? "page" : undefined} className={chip(!active)}>All</Link>
            {chipList.map((c) => (
              <Link key={c.id} href={qs({ concern: c.slug }) + "#find-h"} scroll={false} aria-current={active?.id === c.id ? "page" : undefined} className={chip(active?.id === c.id)}>{c.name}</Link>
            ))}
          </nav>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {cardList.map((c) => {
              const on = active?.id === c.id;
              return (
                <li key={c.id}>
                  <Link
                    href={qs({ concern: c.slug }) + "#stories"}
                    className={`group flex h-full flex-col items-center gap-1.5 rounded-xl px-3 pb-4 pt-5 text-center shadow-[0_4px_0_#E4DCC8] transition-transform hover:-translate-y-0.5 sm:px-4 sm:pt-6 ${on ? "bg-[#174D36]" : "bg-white"}`}
                  >
                    <ConcernArt icon={c.icon} on={on} />
                    <span className={`mt-3 font-display text-[17px] font-semibold leading-tight sm:text-lg ${on ? "text-white" : "text-[#174D36]"}`}>{c.name}</span>
                    {c.tagline && <span className={`text-[12.5px] leading-snug ${on ? "text-[#c9d4c8]" : "text-[#5c6b61]"}`}>{c.tagline}</span>}
                    <span className={`mt-auto pt-2 text-[12.5px] font-medium ${on ? "text-[#E7C88F]" : "text-[#397C42]"} group-hover:underline`}>Read stories</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/concerns" className="btn mt-8 h-11 border border-[#174D36] px-6 text-sm text-[#174D36] hover:bg-white">See all concerns</Link>
        </div>
      </section>

      {/* 03 · Videos */}
      <section id="stories" aria-labelledby="stories-h" className="relative scroll-mt-32 overflow-hidden bg-[#F8F7F1] pt-14 sm:pt-16">
        <svg aria-hidden="true" viewBox="0 0 120 120" className="pointer-events-none absolute -right-6 top-10 w-24 -rotate-12 sm:w-28">
          <path d="M8 112C6 60 40 14 112 8c4 62-36 104-104 104z" fill="#D7E5C2" /><path d="M8 112L112 8" stroke="#fff" strokeOpacity=".6" />
        </svg>
        <div className="container-x relative text-center">
          <Eyebrow>Watch their stories</Eyebrow>
          <H2 id="stories-h">Real people, in their own words</H2>
          <p className="mt-2 text-[#4b5a50]">Tap the i on a video for details.</p>
        </div>
        <div className="relative mt-8">
          {videosFallback && (
            <p className="container-x -mt-2 mb-6 text-center text-[#5c6b61]">
              No videos for {active?.name} yet. Here are stories from our other patients.
            </p>
          )}
          {videos.length ? (
            <>
              <VideoTestimonials key={videosFallback ? "all" : active?.id ?? "all"} items={videos} step={6} heading={false} captions />
              <p className="container-x pb-10 text-center text-xs text-[#6b756e]">These are our customers’ own words. Individual results vary.</p>
            </>
          ) : (
            <p className="container-x pb-14 text-center text-[#5c6b61]">No videos yet.</p>
          )}
        </div>
      </section>

      {/* 04 · Results */}
      <section id="results" aria-labelledby="results-h" className="scroll-mt-32 py-14 sm:py-16">
        <div className="container-x max-w-[1120px]">
          <div className="text-center">
            <Eyebrow>Real results</Eyebrow>
            <H2 id="results-h">{settings.resultsCount.toLocaleString("en-IN")}+ real results</H2>
            <p className="mt-3 text-[#4b5a50]">Tap any result to see it full screen. Results may vary from person to person.</p>
          </div>
          {resultsFallback && (
            <p className="mt-6 text-center text-[#5c6b61]">No before-and-after photos for {active?.name} yet. Here are results from our other patients.</p>
          )}
          {results.length ? (
            <ResultsGallery key={resultsFallback ? "all" : active?.id ?? "all"} items={results} step={6} className="mt-8" />
          ) : (
            <p className="mt-8 text-center text-[#5c6b61]">No before-and-after photos for {active?.name ?? "this concern"} yet.</p>
          )}
          <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl bg-[#EAF2E7] px-5 py-4 sm:flex-row">
            <p className="font-display text-lg text-[#174D36]">Want to know if this is right for you?</p>
            <Link href="/consult" className="btn-primary">Talk to our doctor</Link>
          </div>
        </div>
      </section>

      {/* 05 · Reviews */}
      <section id="reviews" aria-labelledby="reviews-h" className="scroll-mt-32 bg-[#EAF2E7] py-14 sm:py-16">
        <div className="container-x max-w-[1120px]">
          <div className="text-center">
            <Eyebrow>Customer reviews</Eyebrow>
            <H2 id="reviews-h">Genuine reviews from people who use Nupal</H2>
            {reviewsFallback && <p className="mt-3 text-[#5c6b61]">No reviews for {active?.name} yet. Here is what our other customers say.</p>}
          </div>
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[300px_1fr]">
            <div className="flex flex-col gap-4 lg:sticky lg:top-40">
              {reviewsForConcern.length > 0 && (
                <div className="rounded-2xl bg-white p-5">
                  <RatingSummary
                    avg={avg}
                    count={reviewsForConcern.length}
                    byStar={(n) => reviewsForConcern.filter((r) => r.rating === n).length}
                    hrefFor={(n) => qs({ stars: n ? String(n) : null }) + "#reviews"}
                    active={stars}
                  />
                </div>
              )}
              <a href="#share" className="btn-primary justify-center">Write a Review</a>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[#5c6b61]">Sort by</span>
                {([["newest", "Newest"], ["highest", "Highest rated"], ["lowest", "Lowest rated"]] as const).map(([k, l]) => (
                  <Link key={k} href={qs({ sort: k === "newest" ? null : k }) + "#reviews"} scroll={false} className={chip(sort === k).replace("min-h-[44px]", "min-h-[36px]")}>{l}</Link>
                ))}
                {stars && <Link href={qs({ stars: null }) + "#reviews"} scroll={false} className="text-[#397C42] underline">Show all stars</Link>}
              </div>
              {reviewSorted.map((r) => (
                <ReviewCard key={r.id} r={{ ...r, concern: r.product ? null : r.concern }} />
              ))}
              {showQuotes &&
                quotes.map((q) => (
                  <article key={q.name} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[.12em] text-[#A9852F]">From our alopecia patients</p>
                      {hair && <Link href="/success-stories?concern=hair-care#results" className="rounded-full bg-[#EAF2E7] px-2.5 py-0.5 text-xs font-medium text-[#397C42]">Hair Care</Link>}
                    </div>
                    <p className="leading-7 text-[#35514a]">“{q.bio}”</p>
                    <p className="text-sm text-muted"><span className="font-medium text-ink">{q.name}</span>{q.role ? `, ${q.role}` : ""}</p>
                  </article>
                ))}
              {!reviewSorted.length && !showQuotes && <p className="rounded-2xl bg-white p-6 text-center text-[#5c6b61]">No reviews here yet. Be the first to share yours.</p>}
            </div>
          </div>
        </div>
      </section>

      {/* 06 · In the press */}
      {article.image && (
        <section id="press" aria-labelledby="press-h" className="scroll-mt-32 bg-[#F4EBD2] py-14 sm:py-20">
          <div className="container-x grid max-w-[1120px] items-center gap-10 lg:grid-cols-[.9fr_1fr]">
            <Reveal from="left" className="relative mx-auto w-full max-w-[440px]">
              <span aria-hidden="true" className="absolute -top-3 left-1/2 z-10 h-7 w-24 -translate-x-1/2 rotate-[-4deg] bg-[#E2CC92]/90 shadow-sm" />
              <a href={article.image} target="_blank" rel="noopener noreferrer" aria-label="Open the Xpress Focus article full size" className="block -rotate-2 bg-white p-2.5 shadow-[0_24px_50px_-24px_rgba(0,0,0,.45)] transition-transform hover:rotate-0">
                <Image src={article.image} alt="Xpress Focus: Revolutionary treatment for alopecia" width={900} height={1100} sizes="(max-width: 1024px) 88vw, 440px" className="h-auto w-full" />
              </a>
            </Reveal>
            <Reveal from="right">
              <Eyebrow>In the press</Eyebrow>
              <H2 id="press-h">Articles &amp; News</H2>
              <div className="mt-4 space-y-4 leading-8 text-[#33453a]">
                {(article.body ?? "").split(/\n{2,}/).filter(Boolean).map((p) => <p key={p}>{p}</p>)}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={article.image} target="_blank" rel="noopener noreferrer" className="btn-primary">Read the article</a>
                <Link href="/consult" className="btn-outline">Talk to our doctor</Link>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* 07 · Share your story */}
      <section id="share" aria-labelledby="share-h" className="scroll-mt-32 bg-[#EAF2E7] py-14 sm:py-20">
        <div className="container-x grid max-w-[1120px] items-start gap-10 lg:grid-cols-[.85fr_1fr]">
          <div>
            <Eyebrow>Write a review | Share your story</Eyebrow>
            <H2 id="share-h">Tried Nupal?<br />Tell us how it went.</H2>
            <p className="mt-4 max-w-[44ch] text-lg leading-8 text-[#4b5a50]">Your words can help someone else take the first step. It takes two minutes, and you choose what is shown.</p>
            <ul className="mt-5 flex flex-col gap-2 text-[#33453a]">
              {["Your name can be shortened, a first name is fine", "Photos and videos are optional", "We show your story only with your yes"].map((t) => (
                <li key={t} className="flex items-start gap-2"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#84B641]" />{t}</li>
              ))}
            </ul>
          </div>
          <StoryForm
            products={products.map((p) => ({ value: `p:${p.id}`, label: p.name }))}
            concerns={concerns.map((c) => ({ value: `c:${c.id}`, label: c.name }))}
          />
        </div>
      </section>

      {/* 08 · Numbers + consultation */}
      <section aria-labelledby="start-h" className="py-14 sm:py-16">
        <div className="container-x max-w-[1120px]">
          <ul className="grid grid-cols-3 divide-x divide-[#e3dccd] text-center">
            {[
              [60, "", "Years of experience"],
              [settings.resultsCount, "+", "Hair regrowth results"],
              [doctorCount, "", "Ayurvedic experts"],
            ].map(([n, suf, l]) => (
              <li key={l as string} className="px-2">
                <p className="font-display text-[clamp(28px,4vw,48px)] font-semibold text-[#3A7D44]"><CountUp to={n as number} />{suf}</p>
                <p className="text-[13px] text-[#5c6b61] sm:text-sm">{l}</p>
              </li>
            ))}
          </ul>
          <div className="relative mt-10 grid items-center gap-6 overflow-hidden rounded-3xl bg-[#174D36] p-7 text-white sm:p-10 lg:grid-cols-[1.2fr_.8fr]">
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-[#2B6E46]/60" />
            <div className="relative">
              <h2 id="start-h" className="text-[clamp(28px,3.4vw,42px)] font-semibold leading-tight text-white">Start your own<br /><span className="text-[#E7C88F]">story with Nupal</span></h2>
              <p className="mt-3 max-w-[48ch] text-[#c9d4c8]">Talk to our Ayurvedic doctors and get a plan made for you. Join the people who found their answer with Nupal.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href="/consult" className="btn h-12 justify-center bg-[#E7C88F] px-7 text-[#1b1608] hover:bg-[#f0d7a6]">Book a Consultation</Link>
                <Link href="/shop" className="btn h-12 justify-center border border-white/60 px-7 text-white hover:bg-white/10">Shop All</Link>
              </div>
            </div>
            <div className="relative rounded-2xl border border-white/25 bg-white/5 p-6 text-center">
              <p className="font-display text-xl text-white">Talk to a doctor</p>
              <p className="mt-2 text-sm text-[#c9d4c8]">Share your concern and get a personalised plan.</p>
              <Link href="/consult" className="btn mt-4 w-full justify-center bg-white text-[#174D36] hover:bg-cream">Consult Our Doctor</Link>
              {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-[#c9d4c8] underline">or message us on WhatsApp</a>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
