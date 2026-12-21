"use client";

import Link from "next/link";
import { useState } from "react";
import { CONCERN_EVENT } from "@/lib/consult";
import { ConcernArt } from "../success-stories/ConcernArt";

type Item = { label: string; name: string; slug: string | null; icon: string | null };

const SKIN = "#C98E62";
const HAIR = "#2A211C";

/** The six types of alopecia as small drawn heads (top view or front view). */
const TYPES: { name: string; bg: string; art: React.ReactNode }[] = [
  {
    name: "Areata",
    bg: "#F2C9A8",
    art: (
      <>
        <circle cx="40" cy="34" r="22" fill={HAIR} />
        <ellipse cx="33" cy="28" rx="5.5" ry="5" fill={SKIN} />
        <ellipse cx="48" cy="38" rx="4.5" ry="4" fill={SKIN} />
        <ellipse cx="36" cy="44" rx="3.2" ry="2.8" fill={SKIN} />
      </>
    ),
  },
  {
    name: "Totalis",
    bg: "#BFD6EA",
    art: (
      <>
        <ellipse cx="22" cy="36" rx="3" ry="5" fill="#B97E57" />
        <ellipse cx="58" cy="36" rx="3" ry="5" fill="#B97E57" />
        <ellipse cx="40" cy="32" rx="18" ry="21" fill={SKIN} />
        <path d="M31 30h6M43 30h6" stroke="#5a3c2c" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="34" cy="34" r="1.3" fill={HAIR} />
        <circle cx="46" cy="34" r="1.3" fill={HAIR} />
        <path d="M36 43c3 2 5 2 8 0" fill="none" stroke="#8A4A2E" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Universalis",
    bg: "#D6CBEA",
    art: (
      <>
        <ellipse cx="22" cy="36" rx="3" ry="5" fill="#C99C7C" />
        <ellipse cx="58" cy="36" rx="3" ry="5" fill="#C99C7C" />
        <ellipse cx="40" cy="32" rx="18" ry="21" fill="#D9AE8C" />
        <circle cx="34" cy="34" r="1.3" fill={HAIR} />
        <circle cx="46" cy="34" r="1.3" fill={HAIR} />
        <path d="M36 43c3 2 5 2 8 0" fill="none" stroke="#8A4A2E" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Androgenetic",
    bg: "#F2C9A8",
    art: (
      <>
        <circle cx="40" cy="34" r="22" fill={HAIR} />
        <circle cx="40" cy="31" r="12" fill={SKIN} />
        <path d="M33 25l2 3M45 24l-2 3M38 21v3M47 32l-3 1M32 35l3-1" stroke={HAIR} strokeWidth="1.2" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Telogen Effluvium",
    bg: "#BFD6EA",
    art: (
      <>
        <circle cx="40" cy="34" r="22" fill="#6B5446" />
        {[
          [30, 24], [40, 20], [50, 26], [27, 35], [36, 31], [45, 34], [53, 38], [32, 44], [42, 43], [48, 48], [35, 51],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#D7A57E" />
        ))}
      </>
    ),
  },
  {
    name: "Traction",
    bg: "#D6CBEA",
    art: (
      <>
        <circle cx="40" cy="11" r="7" fill={HAIR} />
        <path d="M22 34c0-13 8-21 18-21s18 8 18 21c-3-6-6-8-9-8l-3-5h-12l-3 5c-3 0-6 2-9 8z" fill={HAIR} />
        <ellipse cx="40" cy="36" rx="16" ry="18" fill={SKIN} />
        <path d="M27 28c2-5 6-8 13-8s11 3 13 8c-3-3-6-3-8-2h-10c-2-1-5-1-8 2z" fill={HAIR} />
        <circle cx="34" cy="37" r="1.3" fill={HAIR} />
        <circle cx="46" cy="37" r="1.3" fill={HAIR} />
        <path d="M36 45c3 2 5 2 8 0" fill="none" stroke="#8A4A2E" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
];

/** Tell the booking form about the concern and bring it into view. */
function book(label: string) {
  window.dispatchEvent(new CustomEvent(CONCERN_EVENT, { detail: label }));
  document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/**
 * "Tell us your concern": chips that set the optional concern in the booking form, with a panel under them.
 * Hair loss and alopecia gets the six-types panel; the other concerns get a short panel with a link to their page.
 */
export function ConcernSection({ items }: { items: Item[] }) {
  const [on, setOn] = useState(items[0]?.label ?? "");
  const [told, setTold] = useState(false);
  const cur = items.find((i) => i.label === on) ?? items[0];
  if (!cur) return null;
  const hair = cur.slug === "hair-care";

  return (
    <>
      <div role="group" aria-label="Health concerns" className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {items.map((i) => (
          <button
            key={i.label}
            type="button"
            aria-pressed={on === i.label}
            onClick={() => {
              setOn(i.label);
              setTold(true);
              window.dispatchEvent(new CustomEvent(CONCERN_EVENT, { detail: i.label }));
            }}
            className={`flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-[13.5px] font-medium transition-colors ${
              on === i.label ? "border-[#174D36] bg-[#174D36] text-white" : "border-[#d9d4c4] bg-white text-[#174D36] hover:border-[#397C42]"
            }`}
          >
            {i.label}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 min-h-[20px] text-center text-[13px] text-[#5c6b61]">
        {told ? `“${cur.label}” is added to your booking, so the doctor can prepare.` : ""}
      </p>

      <div className="relative mt-5 grid items-center gap-8 overflow-hidden rounded-3xl bg-[#174D36] p-7 text-white sm:p-10 lg:grid-cols-[1fr_1.05fr]">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-[#2B6E46]/70" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#1F5B3F]" />
        <div className="relative">
          <h3 className="text-[clamp(26px,3vw,38px)] font-semibold leading-tight text-white">{hair ? "Hair loss or alopecia?" : `${cur.label}?`}</h3>
          <p className="mt-3 max-w-[46ch] leading-7 text-[#d6e2d6]">
            {hair
              ? "Our doctors treat all six types of alopecia, in person at our Kochi clinic or online by video."
              : "Tell our doctor about it on a video call. They ask about your symptoms, food and daily routine, then suggest medicines and a plan made for you."}
          </p>
          <div className="mt-6 hidden flex-col gap-3 sm:flex-row lg:flex">
            <Buttons cur={cur} hair={hair} />
          </div>
        </div>

        <div className="relative">
          {hair ? (
            <ul className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {TYPES.map((t) => (
                <li key={t.name} className="flex flex-col items-center gap-1.5">
                  <span className="block w-full overflow-hidden rounded-xl" style={{ background: t.bg }}>
                    <svg viewBox="0 0 80 64" aria-hidden="true" className="block w-full">
                      <ellipse cx="40" cy="72" rx="30" ry="16" fill="#4E7B55" />
                      {t.art}
                    </svg>
                  </span>
                  <span className="text-center text-[12px] font-medium leading-tight text-[#e6eee5] sm:text-[13px]">{t.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex justify-center lg:justify-end">
              <span className="scale-[1.6] sm:scale-[1.9]">
                <ConcernArt icon={cur.icon} on />
              </span>
            </div>
          )}
        </div>

        <div className="relative flex flex-col gap-3 sm:flex-row lg:hidden">
          <Buttons cur={cur} hair={hair} />
        </div>
      </div>
    </>
  );
}

function Buttons({ cur, hair }: { cur: Item; hair: boolean }) {
  return (
    <>
      <button type="button" onClick={() => book(cur.label)} className="btn h-12 justify-center bg-[#E7C88F] px-7 text-[#1b1608] hover:bg-[#f0d7a6]">
        Book a Video Consultation
      </button>
      {cur.slug && (
        <Link href={`/concern/${cur.slug}`} className="btn h-12 justify-center border border-white/60 px-7 text-white hover:bg-white/10">
          {hair ? "See Alopecia Care" : `See ${cur.name}`}
        </Link>
      )}
    </>
  );
}
