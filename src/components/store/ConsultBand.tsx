import Image from "next/image";
import Link from "next/link";
import { DoctorPhoto } from "./DoctorPhoto";
import { Reveal } from "./Reveal";

export type ConsultDoctor = { id: string; name: string; qualifications: string; experience: string; photo: string | null };
export type ConsultType = { name: string; fee: number | null };

/**
 * Homepage “Meet our doctors” (client corrections, Dec 2026): centred heading and line, the two doctors in a warm
 * “clinic” panel (shelves of jars and a window drawn faintly behind them), then Book a Consultation centred under
 * the cards, with the round WhatsApp button.
 */
export function ConsultBand({ doctors, types, waDigits }: { doctors: ConsultDoctor[]; types: ConsultType[]; waDigits: string }) {
  const docs = doctors.slice(0, 2);
  const fees = types.map((t) => t.fee).filter((f): f is number => typeof f === "number" && f > 0);
  const fromFee = fees.length ? Math.min(...fees) : null;
  return (
    <section aria-labelledby="consult" className="relative overflow-hidden bg-[#E9F2E5]">
      {/* leaf in the corner, as in the PDF */}
      <svg viewBox="0 0 120 120" aria-hidden="true" className="pointer-events-none absolute -bottom-6 -left-6 w-24 opacity-90 sm:w-32">
        <path d="M8 118C4 70 30 28 90 10c6 58-24 98-82 108z" fill="#3E8A47" />
        <path d="M10 116C40 80 62 52 88 14" stroke="#7CBF55" strokeWidth="2" fill="none" />
      </svg>

      <div className="container-x relative py-14 sm:py-20 lg:py-24">
        <Reveal className="text-center">
          <h2 id="consult" className="text-[clamp(30px,3.2vw,40px)] leading-tight text-[#174D36]">Meet our doctors</h2>
          <p className="mx-auto mt-3 max-w-[560px] text-base leading-7 text-[#555E54]">Consult online, from the comfort of your home. 20 minutes, with a Google Meet link by email.</p>
        </Reveal>
        {/* Doctors in the clinic panel */}
        <Reveal className="mt-8">
          <div className="relative mx-auto max-w-[540px] overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#FBF4E6_0%,#F3E6CC_100%)] px-5 pb-6 pt-14 sm:px-8 sm:pt-16">
            {/* faint clinic backdrop: shelves of jars and a window */}
            <svg viewBox="0 0 540 300" aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 w-full opacity-[.32]">
              {[0, 1].map((r) => (
                <g key={r} transform={`translate(24 ${46 + r * 86})`}>
                  {[0, 1, 2, 3, 4, 5].map((j) => (
                    <g key={j} transform={`translate(${j * 36} 0)`}>
                      <rect x="2" y="0" width="22" height="7" rx="2" fill="#6B4A2A" />
                      <rect x="0" y="6" width="26" height={j % 2 ? 44 : 38} rx="5" fill={j % 3 === 1 ? "#8A5A2E" : "#C08A4A"} transform={`translate(0 ${j % 2 ? 0 : 6})`} />
                    </g>
                  ))}
                  <rect x="-6" y="52" width="232" height="5" rx="2" fill="#8A6A44" />
                </g>
              ))}
              <g transform="translate(372 26)">
                <rect width="136" height="176" rx="6" fill="#FFFDF7" stroke="#D9C49E" strokeWidth="5" />
                <path d="M68 0v176M0 88h136" stroke="#D9C49E" strokeWidth="5" />
                <path d="M26 166c-4-30 6-52 26-64 4 30-6 52-26 64zM104 166c6-26 0-46-20-58-6 26 0 46 20 58z" fill="#7CBF55" />
              </g>
            </svg>

            <span className="absolute left-4 top-4 z-10 rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-[#174D36] shadow-sm backdrop-blur sm:left-6 sm:top-5">
              <span className="sm:hidden">Our physicians</span>
              <span className="hidden sm:inline">Our Ayurvedic physicians</span>
            </span>

            <ul className={`relative grid gap-3 sm:gap-5 ${docs.length > 1 ? "grid-cols-2" : "mx-auto max-w-[260px] grid-cols-1"}`}>
              {docs.map((d, i) => (
                <li key={d.id} className={docs.length > 1 && i === 1 ? "sm:mt-8" : ""}>
                  <Link href="/consult" className="group block">
                    <span className={`relative block aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-2xl shadow-[0_24px_40px_-28px_rgba(23,77,54,.7)] ${i % 2 ? "bg-[#E3EDE0]" : "bg-[#F6EBD6]"}`}>
                      {d.photo ? (
                        <Image src={d.photo} alt={d.name} fill sizes="(max-width: 1024px) 45vw, 250px" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]" />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <DoctorPhoto src={null} name={d.name} size={110} />
                        </span>
                      )}
                    </span>
                    <span className="relative -mt-6 mx-2 block rounded-2xl bg-white px-3 py-2.5 text-center shadow-[0_10px_24px_-18px_rgba(23,77,54,.6)] sm:mx-3 sm:py-3">
                      <span className="block font-display text-[15px] leading-tight text-[#174D36] sm:text-lg">{d.name}</span>
                      <span className="mt-0.5 block text-[11px] text-[#555E54] sm:text-xs">
                        {d.qualifications}
                        {d.experience ? ` · ${d.experience}` : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            {fromFee && (
              <span className="absolute right-4 top-4 z-10 rounded-full bg-[#174D36] px-3 py-1.5 text-xs font-medium text-white shadow-md sm:right-6 sm:top-5">
                Consultation from ₹{fromFee}
              </span>
            )}
          </div>
        </Reveal>

        <div className="mt-8 flex items-center justify-center gap-4">
          <Link href="/consult" className="inline-flex h-[52px] items-center justify-center rounded-lg bg-[#174D36] px-8 text-base font-medium text-white transition-colors hover:bg-[#397C42] sm:h-14">
            Book a Consultation
          </Link>
          <a
            href={waDigits ? `https://wa.me/${waDigits}` : "/contact-us"}
            {...(waDigits ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="group flex shrink-0 flex-col items-center gap-1 text-[11px] font-medium text-[#174D36]"
            aria-label="Chat with us on WhatsApp"
          >
            <span className="grid h-[52px] w-[52px] place-items-center rounded-full bg-[#25A85A] text-white shadow-[0_10px_20px_-10px_rgba(37,168,90,.8)] transition-transform group-hover:scale-105 sm:h-14 sm:w-14">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.3z" />
              </svg>
            </span>
            <span className="hidden sm:block">Chat with us</span>
          </a>
        </div>
      </div>
    </section>
  );
}
