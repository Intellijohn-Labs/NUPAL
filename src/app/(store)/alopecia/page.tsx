import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { cardInclude, toCard } from "@/lib/catalog";
import type { CardsData, HeroData, PeopleData, StatsData, TextData } from "@/lib/blocks";
import { StoryBanner, Arch } from "@/components/store/StoryBanner";
import { Reveal } from "@/components/store/Reveal";
import { CountUp } from "@/components/store/CountUp";
import { ResultsGallery } from "@/components/store/ResultsGallery";
import { ProductCard } from "@/components/store/ProductCard";
import { DoctorPhoto } from "@/components/store/DoctorPhoto";
import { FinalCta } from "@/components/store/FinalCta";

export const metadata: Metadata = {
  title: "Alopecia Treatment – Ayurvedic Hair Regrowth",
  description:
    "Ayurvedic treatment for every type of alopecia at Nupal’s NKP Vaidyar’s clinic, Kochi. See real hair regrowth results and book a video consultation with our doctors.",
  alternates: { canonical: "/alopecia" },
};

/*
 * Alopecia treatment page (from the old nupalremedies.com/alopecia/ page).
 * Words, photos, types, testimonials, article and FAQs: Admin → Pages & policies → Alopecia Treatment
 * (blocks matched by their section address: hero, about, stats, types, testimonials, article, faq).
 * Results come from Admin → Results (tagged Hair Care), doctors from Admin → Doctors,
 * products from the Hair Care concern.
 */

const BOOK = "/consult?concern=Hair#book";

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-[12px] font-semibold uppercase tracking-[.18em] ${light ? "text-[#E7C88F]" : "text-[#397C42]"}`}>{children}</p>;
}
function H2({ id, children, light = false }: { id: string; children: React.ReactNode; light?: boolean }) {
  return <h2 id={id} className={`mt-2 text-[clamp(28px,3.4vw,44px)] font-semibold leading-tight ${light ? "text-white" : "text-[#174D36]"}`}>{children}</h2>;
}
const paras = (s?: string) => (s ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

export default async function AlopeciaPage() {
  const page = await db.page.findUnique({ where: { slug: "alopecia" }, include: { blocks: { orderBy: { sortOrder: "asc" } } } });
  const block = <T,>(anchor: string) => {
    const b = page?.blocks.find((x) => x.anchor === anchor);
    return { title: b?.title?.trim() ?? "", data: (b?.data ?? {}) as T, on: Boolean(b) };
  };
  const hero = block<HeroData>("hero").data;
  const about = block<TextData>("about");
  const stats = block<StatsData>("stats").data.stats ?? [];
  const types = block<PeopleData>("types");
  const voices = block<PeopleData>("testimonials");
  const article = block<TextData>("article");
  const faq = block<CardsData>("faq");

  const hair = await db.concern.findFirst({ where: { slug: "hair-care" }, select: { id: true } });
  const [results, doctors, products, settings] = await Promise.all([
    db.result.findMany({
      where: { status: "PUBLISHED", consent: true, ...(hair ? { concernIds: { has: hair.id } } : {}) },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      take: 6,
      select: { id: true, patientId: true, beforeUrl: true, afterUrl: true, imageUrl: true },
    }),
    db.doctor.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    hair
      ? db.product.findMany({ where: { isActive: true, concerns: { some: { concernId: hair.id } } }, include: cardInclude, orderBy: [{ isBestseller: "desc" }, { sortOrder: "asc" }], take: 4 })
      : Promise.resolve([]),
    getSettings(),
  ]);
  const wa = settings.whatsappNumber.replace(/\D/g, "");
  const lines = (hero.headline || "Natural Hair Regrowth,\nThe Ayurvedic Way.").split("\n").map((l) => l.trim()).filter(Boolean);
  const heroImg = about.data.image || types.data.people?.find((p) => p.photo)?.photo || null;

  return (
    <div>
      <StoryBanner
        id="alo-h"
        eyebrow={hero.eyebrow || "Alopecia Care | NKP Vaidyar’s Clinic"}
        lines={lines}
        text={hero.text || "Ayurvedic treatment for every type of hair loss, guided by our doctors in Kochi."}
        ctas={[
          { label: hero.cta1Label || "Book a Consultation", href: hero.cta1Href || BOOK, primary: true },
          { label: hero.cta2Label || "See Real Results", href: hero.cta2Href || "#results" },
        ]}
        media={
          <Arch>
            {heroImg ? (
              <Image src={heroImg} alt="Hair regrowth after Ayurvedic alopecia treatment" fill priority sizes="(max-width: 1024px) 46vw, 290px" className="object-cover" />
            ) : (
              <div className="h-full w-full bg-[#2A6C4C]" />
            )}
          </Arch>
        }
        badgeIcon={
          <span aria-hidden="true" className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-[#174D36] text-[15px] font-semibold text-[#E7C88F] shadow-[inset_0_0_0_2px_#174D36,inset_0_0_0_4px_#E7C88F]">60</span>
        }
        badgeTitle="Ayurvedic care since 1960"
        badgeSub="Nupal · NKP Vaidyar’s clinic, Kochi"
        scrollHref="#about"
      />

      {/* About the treatment + numbers */}
      <section id="about" aria-labelledby="about-h" className="scroll-mt-28 bg-[#F4EBD2] py-14 sm:py-20">
        <div className="container-x max-w-[1120px]">
          {stats.length > 0 && (
            <ul className="mb-12 grid grid-cols-2 overflow-hidden rounded-2xl bg-[#174D36] lg:grid-cols-4">
              {stats.slice(0, 4).map((s, i) => (
                <li key={s.label}>
                  <Reveal index={i} className="h-full">
                    <div className={`h-full px-4 py-5 text-center sm:py-7 ${i % 2 ? "border-l border-white/15" : ""} ${i > 1 ? "border-t border-white/15 lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
                      <p className="font-display text-[clamp(32px,4vw,46px)] font-semibold leading-none text-white"><CountUp to={s.value} />{s.suffix}</p>
                      <p className="mt-2 text-[13.5px] leading-5 text-[#E7C88F]">{s.label}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
          <Reveal>
            <Eyebrow>Our approach</Eyebrow>
            <H2 id="about-h">{about.title || "Treating the Root Cause of Hair Loss"}</H2>
            <div className="mt-5 max-w-[68ch] space-y-4 text-[17px] leading-8 text-[#33453a]">
              {paras(about.data.body).map((p) => <p key={p}>{p}</p>)}
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={BOOK} className="btn-primary">Book a Video Consultation</Link>
              {wa && (
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Hello Nupal, I would like to know about your alopecia treatment.")}`} target="_blank" rel="noopener noreferrer" className="btn-outline">
                  Ask on WhatsApp
                </a>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Types of alopecia */}
      {(types.data.people?.length ?? 0) > 0 && (
        <section aria-labelledby="types-h" className="bg-white py-14 sm:py-20">
          <div className="container-x max-w-[1120px]">
            <Reveal className="text-center">
              <Eyebrow>Every type, one approach</Eyebrow>
              <H2 id="types-h">{types.title || "Types of Alopecia We Treat"}</H2>
            </Reveal>
            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {types.data.people!.map((t, i) => (
                <li key={t.name}>
                  <Reveal index={i % 3} className="h-full">
                    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E3E8E0] bg-[#FBFAF6]">
                      {t.photo && (
                        <div className="relative aspect-[4/3]">
                          <Image src={t.photo} alt={t.name} fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 360px" className="object-cover" />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col gap-1.5 p-5">
                        <h3 className="font-display text-xl text-[#174D36]">{t.name}</h3>
                        {t.role && <p className="text-[13px] font-medium uppercase tracking-[.08em] text-[#A9852F]">{t.role}</p>}
                        <p className="leading-7 text-[#4b5a50]">{t.bio}</p>
                      </div>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Real results */}
      {results.length > 0 && (
        <section id="results" aria-labelledby="results-h" className="scroll-mt-28 bg-[#D9F0D4] py-14 sm:py-20">
          <div className="container-x max-w-[1120px]">
            <Reveal className="text-center">
              <Eyebrow>Real results</Eyebrow>
              <H2 id="results-h">Before and After</H2>
              <p className="mx-auto mt-3 max-w-[60ch] leading-7 text-[#4b5a50]">Photos shared with consent by people treated at our clinic. Drag the slider to compare.</p>
            </Reveal>
            <ResultsGallery items={results} className="mt-10" />
            <div className="mt-8 flex flex-col items-center gap-2 text-center">
              <Link href="/results" className="btn-primary">See all results</Link>
              <p className="text-xs text-[#5c6b61]">Results may vary from person to person.</p>
            </div>
          </div>
        </section>
      )}

      {/* Doctors */}
      {doctors.length > 0 && (
        <section aria-labelledby="docs-h" className="bg-[#F7F4EE] py-14 sm:py-20">
          <div className="container-x max-w-[1120px]">
            <Reveal className="text-center">
              <Eyebrow>Your doctors</Eyebrow>
              <H2 id="docs-h">Guided by Experienced Ayurvedic Physicians</H2>
            </Reveal>
            <ul className="mt-10 grid gap-5 md:grid-cols-2">
              {doctors.map((d, i) => (
                <li key={d.id}>
                  <Reveal index={i} className="h-full">
                    <article className="flex h-full flex-col gap-4 rounded-2xl bg-white p-6 sm:flex-row">
                      <div className="shrink-0"><DoctorPhoto src={d.photo} name={d.name} size={112} /></div>
                      <div className="flex flex-col gap-2">
                        <h3 className="font-display text-2xl text-[#174D36]">{d.name}</h3>
                        <p className="text-sm text-[#5c6b61]">{d.qualifications}{d.experience ? ` · ${d.experience}` : ""}</p>
                        {d.bio && <p className="leading-7 text-[#33453a]">{d.bio}</p>}
                        <Link href={`/consult?concern=Hair#book`} className="btn-primary mt-2 self-start">Book a video consultation</Link>
                      </div>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Testimonials */}
      {(voices.data.people?.length ?? 0) > 0 && (
        <section aria-labelledby="voices-h" className="bg-white py-14 sm:py-20">
          <div className="container-x max-w-[1120px]">
            <Reveal className="text-center">
              <Eyebrow>In their words</Eyebrow>
              <H2 id="voices-h">{voices.title || "What Our Patients Say"}</H2>
            </Reveal>
            <ul className="mt-10 grid gap-5 md:grid-cols-3">
              {voices.data.people!.map((v, i) => (
                <li key={v.name}>
                  <Reveal index={i} className="h-full">
                    <figure className="m-0 flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#E3E8E0] bg-[#FBFAF6] p-6">
                      <blockquote className="m-0 font-display text-[19px] leading-8 text-[#1D2A22]">“{v.bio}”</blockquote>
                      <figcaption className="flex items-center gap-3">
                        {v.photo ? (
                          <Image src={v.photo} alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover" />
                        ) : (
                          <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-[#174D36] font-semibold text-[#E7C88F]">{v.name.slice(0, 1)}</span>
                        )}
                        <span>
                          <span className="block font-semibold text-[#174D36]">{v.name}</span>
                          {v.role && <span className="text-sm text-[#5c6b61]">{v.role}</span>}
                        </span>
                      </figcaption>
                    </figure>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* In the news */}
      {article.on && (article.data.body || article.data.image) && (
        <section aria-labelledby="news-h" className="bg-[#174D36] py-14 text-white sm:py-20">
          <div className="container-x grid max-w-[1120px] items-center gap-10 lg:grid-cols-[1fr_.9fr]">
            <Reveal from="left">
              <Eyebrow light>In the news</Eyebrow>
              <H2 id="news-h" light>{article.title || "Featured in Xpress Focus"}</H2>
              <div className="mt-5 space-y-4 leading-8 text-[#d6e2d6]">
                {paras(article.data.body).map((p) => <p key={p}>{p}</p>)}
              </div>
            </Reveal>
            {article.data.image && (
              <Reveal from="right">
                <a href={article.data.image} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl bg-white p-2 shadow-xl" aria-label="Open the newspaper article full size">
                  <Image src={article.data.image} alt="Xpress Focus article: Revolutionary treatment for alopecia" width={900} height={1100} sizes="(max-width: 1024px) 92vw, 460px" className="h-auto w-full rounded-xl" />
                </a>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* Products */}
      {products.length > 0 && (
        <section aria-labelledby="prod-h" className="bg-white py-14 sm:py-20">
          <div className="container-x max-w-[1120px]">
            <Reveal className="text-center">
              <Eyebrow>For healthy hair</Eyebrow>
              <H2 id="prod-h">Hair Care Formulations</H2>
              <p className="mx-auto mt-3 max-w-[60ch] leading-7 text-[#4b5a50]">Your doctor will tell you which medicines suit you. Shop them here any time.</p>
            </Reveal>
            <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {products.map((p) => (
                <li key={p.id}><ProductCard p={toCard(p)} /></li>
              ))}
            </ul>
            <div className="mt-8 text-center">
              <Link href="/concern/hair-care" className="btn-outline">All hair care products</Link>
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {(faq.data.cards?.length ?? 0) > 0 && (
        <section aria-labelledby="faq-h" className="bg-[#F7F4EE] py-14 sm:py-20">
          <div className="container-x max-w-[820px]">
            <Reveal className="text-center">
              <Eyebrow>Questions</Eyebrow>
              <H2 id="faq-h">{faq.title || "Questions, Answered"}</H2>
            </Reveal>
            <div className="mt-8 divide-y divide-[#E3E8E0] rounded-2xl bg-white">
              {faq.data.cards!.map((q, i) => (
                <details key={q.title} open={i === 0} className="group px-5">
                  <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-4 font-medium text-[#174D36]">
                    {q.title}
                    <span aria-hidden="true" className="text-xl text-[#84B641] transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-5 leading-7 text-[#4b5a50]">{q.text}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <FinalCta title="Start Your Journey to Healthy Hair." text="Book a video consultation with our doctors, or explore our hair care formulations." />
    </div>
  );
}
