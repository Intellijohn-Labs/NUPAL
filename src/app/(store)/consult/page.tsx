import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { inr } from "@/lib/format";
import { CONSULT_CONCERNS } from "@/lib/consult";
import { waDigits as toWaDigits } from "@/lib/whatsapp";
import { BookingWidget } from "@/components/store/BookingWidget";
import { ConsultHeroArt } from "./ConsultHeroArt";
import { ConcernSection } from "./ConcernSection";
import { ConsultFaq, type FaqGroup } from "./ConsultFaq";

export const metadata: Metadata = {
  title: "Consult Our Doctor – Ayurvedic Video Consultation",
  description: "Get personal advice for your health concern and the right medicines for you, on a 20-minute video call with Nupal’s Ayurvedic doctors.",
  alternates: { canonical: "/consult" },
};

/*
 * Consult Our Doctor (Page Direction, Dec 2026). Same booking, same price, new look: hero with a video call ·
 * booking (doctor cards + optional concern, then date, details and payment, Meet link) · how it works ·
 * tell us your concern (hair loss and alopecia panel) · questions in four tabs · still have a question.
 */

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-[12px] font-semibold uppercase tracking-[.18em] ${light ? "text-[#E7C88F]" : "text-[#397C42]"}`}>{children}</p>;
}
function H2({ id, children, light = false }: { id: string; children: React.ReactNode; light?: boolean }) {
  return <h2 id={id} className={`mt-2 text-[clamp(28px,3.4vw,44px)] font-semibold leading-tight ${light ? "text-white" : "text-[#174D36]"}`}>{children}</h2>;
}

const listJoin = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

const STEPS: [string, string][] = [
  ["Choose your doctor", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7"],
  ["Pick a date and open time", "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"],
  ["Share your details and pay the fee online", "M3 6h18v12H3zM3 10h18M7 15h4"],
  ["Get your Google Meet link by email", "M3 7h12v10H3zM15 11l6-3v8l-6-3z"],
];

export default async function ConsultPage({ searchParams }: { searchParams: Promise<{ concern?: string }> }) {
  const concern = ((await searchParams).concern ?? "").slice(0, 60);
  const [doctors, types, settings, concernRows] = await Promise.all([
    db.doctor.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.consultationType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getSettings(),
    db.concern.findMany({ where: { active: true, slug: { in: CONSULT_CONCERNS.map((c) => c.slug) } }, select: { slug: true, name: true, icon: true } }),
  ]);

  const video = types.find((t) => t.key === "video") ?? types[0];
  const fee = video?.fee ? inr(video.fee) : null;
  const minutes = video?.durationMin ?? 20;
  // the doctor shown on the video call in the banner (Dr Ambika Roy, per the design), else the first with a photo
  const heroDoctor = doctors.find((d) => /ambika/i.test(d.name)) ?? doctors.find((d) => d.photo) ?? doctors[0] ?? null;
  const languages = [...new Set(doctors.flatMap((d) => d.languages))];
  const doctorNames = listJoin(doctors.map((d) => d.name));
  const wa = toWaDigits(settings.whatsappNumber);
  // Settings → "Customer care" holds e.g. "90617 70099 (9 AM – 5 PM)"; the main phone is the office landline
  const care = settings.customerCareHours ?? "";
  const careNumber = care.match(/\+?\d[\d\s-]{8,}\d/)?.[0].trim() ?? settings.phone.split(",")[0].trim();
  const hours = care.match(/\(([^)]+)\)/)?.[1] ?? "9 AM – 5 PM";
  const tel = toWaDigits(careNumber);
  const concernItems = CONSULT_CONCERNS.map((c) => {
    const row = concernRows.find((r) => r.slug === c.slug);
    return { label: c.label, name: row?.name ?? c.name, slug: row ? c.slug : null, icon: row?.icon ?? null };
  });

  const faq: FaqGroup[] = [
    {
      tab: "Before you book",
      short: "Before",
      items: [
        ["Who will I speak with?", doctors.length > 1
          ? `${doctorNames}, both BAMS-qualified Ayurvedic physicians. Pick one, or choose First available.`
          : `${doctorNames || "Our doctor"}, a BAMS-qualified Ayurvedic physician.`],
        ["Which health concerns can the doctors help with?", "Our doctors see concerns from hair loss, skin and women’s health to digestion, heart, joints and diabetes. Not sure? Tell us your concern when you book."],
        ["Is a video consultation as good as visiting in person?", "Ayurvedic consultation is largely a conversation about your symptoms, food and daily routine, and that works well on video. If the doctor feels an in-person visit would help, they will tell you."],
        ["What should I keep ready?", "Past prescriptions and reports, a list of medicines you take now, and a quiet place with good light so the doctor can see you clearly."],
        ["Do I need to create an account?", "No. Your name, WhatsApp number and email are enough to book."],
      ],
    },
    {
      tab: "On the call",
      short: "On the call",
      items: [
        [`What happens during the ${minutes} minutes?`, "The doctor asks about your concern, health history, food, sleep and routine, then explains what they suggest for you."],
        ["Can a family member join the call?", "Yes. Share the Google Meet link with anyone who should be there."],
        ["Which languages can I speak in?", `${listJoin(languages.length ? languages : ["Malayalam", "English"])}.`],
        ["What if my connection drops?", "Rejoin with the same link. If you cannot, message us on WhatsApp and we will help you find a new time."],
      ],
    },
    {
      tab: "After the call",
      short: "After",
      items: [
        ["Will I get medicines and a plan?", "Your doctor suggests medicines and a plan made for you. You can order them from Nupal, with Cash on Delivery available."],
        ["Can I book a follow-up?", "Yes. Book another video call with the same doctor to review how you are doing."],
        ["Can I reschedule or cancel?", "Yes, by replying to your confirmation email or messaging us on WhatsApp. If we cancel, your fee is refunded."],
        ["Is my health information private?", "Yes. Your details are visible only to our doctors and authorised Nupal staff."],
      ],
    },
    {
      tab: "Hair & alopecia",
      short: "Hair",
      items: [
        ["Can I consult about hair loss online?", "Yes. You can start with a video call, and it helps to keep clear photos of your scalp ready."],
        ["Which types of alopecia do your doctors treat?", "Alopecia Areata, Totalis, Universalis, Androgenetic Alopecia, Telogen Effluvium and Traction Alopecia."],
        ["Do I need to visit Kochi?", "You can begin online. Your doctor will tell you if a visit to Kochi would help."],
        ["How long will it take to see a change?", "Your doctor will explain a realistic timeline for your type after the first consultation. Results vary from person to person."],
      ],
    },
  ];
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.flatMap((g) => g.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))),
  };

  return (
    <div className="bg-[#FBFAF6]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }} />

      {/* 01 · Hero */}
      <section aria-labelledby="consult-h" className="relative overflow-hidden bg-[#174D36] text-white">
        <svg aria-hidden="true" viewBox="0 0 160 170" className="pointer-events-none absolute -bottom-3 left-0 w-[120px] sm:w-[160px]">
          <path d="M10 140C0 80 30 20 100 8c18 50-2 120-90 132z" fill="#2D6E3D" fillOpacity=".9" />
          <path d="M60 172c-6-52 20-104 92-112 10 52-14 104-92 112z" fill="#4E8E3C" fillOpacity=".8" />
          <path d="M40 168L100 6M120 62l18 108" stroke="#A9C79C" strokeOpacity=".55" strokeWidth=".9" />
        </svg>
        <div className="container-x relative grid min-h-[calc(100svh-64px)] items-center gap-12 py-14 lg:min-h-[calc(100svh-112px)] lg:grid-cols-[1.05fr_.95fr]">
          <div className="flex flex-col items-start gap-5">
            <p className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold uppercase tracking-[.14em] text-[#E7C88F]">Video consultation | Ayurvedic doctors</p>
            <h1 id="consult-h" className="text-[clamp(44px,6.4vw,84px)] font-semibold leading-[1.02] text-white">
              Consult
              <br />
              <span className="text-[#E7C88F]">Our Doctor</span>
            </h1>
            <p className="max-w-[46ch] text-lg leading-8 text-[#d6e2d6]">Get personal advice for your health concern and the right medicines for you, on a video call with our doctors.</p>
            <div className="flex w-full gap-3 sm:w-auto">
              <a href="#book" className="btn h-12 flex-1 justify-center whitespace-nowrap bg-[#E7C88F] px-5 text-[#1b1608] hover:bg-[#f0d7a6] sm:flex-none sm:px-7">Book a Video Call</a>
              {wa ? (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn h-12 flex-1 justify-center whitespace-nowrap border border-white/60 px-5 text-white hover:bg-white/10 sm:flex-none sm:px-7">Chat with us</a>
              ) : tel ? (
                <a href={`tel:+${tel}`} className="btn h-12 flex-1 justify-center whitespace-nowrap border border-white/60 px-5 text-white hover:bg-white/10 sm:flex-none sm:px-7">Call us</a>
              ) : null}
            </div>
            <ul className="mt-2 grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:gap-3">
              {[
                [`${minutes} min`, "video call"],
                [fee ?? "Fee", "paid online"],
                ["Google Meet", "link by email"],
              ].map(([big, small]) => (
                <li key={small} className="rounded-xl bg-[#2A6A4B] px-3 py-3 sm:min-w-[128px] sm:px-4">
                  <p className="font-display text-lg text-[#E7C88F] sm:text-2xl">{big}</p>
                  <p className="text-xs text-[#c9d4c8]">{small}</p>
                </li>
              ))}
            </ul>
          </div>
          <ConsultHeroArt doctor={heroDoctor && { name: heroDoctor.name, qualifications: heroDoctor.qualifications, photo: heroDoctor.photo }} />
        </div>
      </section>

      {/* 02 · Book your consultation */}
      <section id="book" aria-labelledby="book-h" className="scroll-mt-24 bg-[#F5EFE2] py-14 sm:py-20">
        <div className="container-x max-w-[1180px]">
          <Eyebrow>Video consultation</Eyebrow>
          <H2 id="book-h">Book your consultation</H2>
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <BookingWidget
              doctors={doctors.map((d) => ({ id: d.id, name: d.name, photo: d.photo, qualifications: d.qualifications }))}
              types={types.map((t) => ({ id: t.id, key: t.key, name: t.name, description: t.description, durationMin: t.durationMin, fee: t.fee }))}
              initialConcern={concern}
            />
            <aside className="flex flex-col gap-4 lg:sticky lg:top-28">
              <div className="rounded-3xl bg-white p-6">
                <h3 className="font-display text-xl text-[#174D36]">What you need to book</h3>
                <ul className="mt-4 flex flex-col gap-3 text-[15px] text-[#33453a]">
                  {["Your name, WhatsApp number and email are enough", "No account needed", "Choose a date and an open time"].map((t) => (
                    <li key={t} className="flex items-start gap-3">
                      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E8F0E4] text-[11px] text-[#2A6A4B]">✓</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-3xl bg-[#174D36] p-6 text-white">
                <h3 className="font-display text-xl text-white">Pay online, join from anywhere</h3>
                <p className="mt-3 text-[15px] leading-7 text-[#d6e2d6]">
                  The fee is paid when you book, through PayU (UPI, cards or net banking). Your Google Meet link arrives by email as soon as payment is confirmed.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 03 · How it works */}
      <section aria-labelledby="how-h" className="py-14 sm:py-20">
        <div className="container-x max-w-[1180px] text-center">
          <Eyebrow>How it works</Eyebrow>
          <H2 id="how-h">Four easy steps</H2>
          <ol className="relative mt-10 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            <span aria-hidden="true" className="absolute left-[12%] right-[12%] top-[38px] hidden h-[2px] bg-[#D9E5D2] lg:block" />
            {STEPS.map(([label, icon], i) => (
              <li key={label} className="relative flex items-center gap-4 rounded-2xl border border-[#ebe6d9] bg-white p-4 lg:flex-col lg:items-center lg:p-6 lg:text-center">
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#174D36] lg:h-14 lg:w-14">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E7C88F" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#84B641] text-[11px] font-bold text-white">{i + 1}</span>
                </span>
                <span className="text-[16px] font-medium text-[#1D2A22]">{label}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 04 · Tell us your concern */}
      <section aria-labelledby="concern-h" className="bg-[#F5EFE2] py-14 sm:py-20">
        <div className="container-x max-w-[1120px]">
          <div className="text-center">
            <Eyebrow>What our doctors see</Eyebrow>
            <H2 id="concern-h">Concerns our doctors treat</H2>
            <p className="mt-3 text-lg text-[#5c6b61]">Pick yours when you book.</p>
          </div>
          <ConcernSection items={concernItems} />
        </div>
      </section>

      {/* 05 · Questions */}
      <section aria-labelledby="faq-h" className="py-14 sm:py-20">
        <div className="container-x max-w-[860px]">
          <div className="text-center">
            <Eyebrow>Questions</Eyebrow>
            <H2 id="faq-h">Questions, answered</H2>
            <p className="mt-3 text-lg text-[#5c6b61]">Short answers before you book.</p>
          </div>
          <ConsultFaq groups={faq} />
        </div>
      </section>

      {/* 06 · Still have a question? */}
      <section aria-labelledby="help-h" className="pb-16">
        <div className="container-x max-w-[1120px]">
          <div className="relative grid items-center gap-8 overflow-hidden rounded-3xl bg-[#174D36] p-7 text-white sm:p-10 lg:grid-cols-[1.3fr_.7fr]">
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-[#2B6E46]/60" />
            <div className="relative">
              <h2 id="help-h" className="text-[clamp(28px,3.4vw,42px)] font-semibold leading-tight text-white">Still have a question?</h2>
              <p className="mt-3 max-w-[48ch] text-lg text-[#c9d4c8]">Our team is happy to help. Customer care: {hours}.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                {tel && <a href={`tel:+${tel}`} className="btn h-12 justify-center bg-[#E7C88F] px-7 text-[#1b1608] hover:bg-[#f0d7a6]">Call customer care</a>}
                {wa && (
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn h-12 justify-center border border-white/60 px-7 text-white hover:bg-white/10">
                    Chat with us
                  </a>
                )}
              </div>
            </div>
            {careNumber && (
              <div className="relative rounded-2xl border border-white/25 bg-white/5 p-6 text-center">
                <p className="text-[12px] font-semibold uppercase tracking-[.16em] text-[#E7C88F]">Customer care</p>
                <a href={`tel:+${tel}`} className="mt-2 block font-display text-3xl text-white">{careNumber}</a>
                <p className="mt-1 text-sm text-[#c9d4c8]">{hours}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
