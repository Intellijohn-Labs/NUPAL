import { iconPath } from "@/lib/icons";

const INK = "#1E1A1A";

/** Drawn pictures for the "Every concern has a story" cards; other concerns use their line icon. */
const ART: Record<string, React.ReactNode> = {
  hair: (
    <>
      <circle cx="40" cy="40" r="25" fill="#C98E62" />
      <circle cx="40" cy="40" r="21" fill={INK} />
      <ellipse cx="33" cy="33" rx="4.5" ry="4" fill="#C98E62" />
      <ellipse cx="48" cy="44" rx="4" ry="3.6" fill="#C98E62" />
      <ellipse cx="38" cy="51" rx="3.2" ry="2.8" fill="#C98E62" />
      <path d="M30 31l5 4M46 42l4 4M36 49l3 3" stroke={INK} strokeWidth="1.2" />
    </>
  ),
  women: (
    <>
      <path d="M24 62c-3-20-2-34 4-41 3-4 7-6 12-6s9 2 12 6c6 7 7 21 4 41z" fill={INK} />
      <path d="M17 80c2-12 11-18 23-18s21 6 23 18z" fill="#B5562F" />
      <rect x="35" y="50" width="10" height="13" fill="#C98F68" />
      <ellipse cx="40" cy="40" rx="13" ry="15" fill="#D9A27C" />
      <path d="M27 38c0-11 6-17 13-17s13 6 13 17c-3-5-7-8-13-8s-10 3-13 8z" fill={INK} />
      <circle cx="40" cy="31.5" r="1.3" fill="#B4532F" />
      <circle cx="35" cy="40" r="1.3" fill={INK} />
      <circle cx="45" cy="40" r="1.3" fill={INK} />
      <path d="M36 46c3 2 5 2 8 0" fill="none" stroke="#8A4A2E" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  heart: <path d="M40 62C28 52 20 44 20 34c0-7 5-12 11-12 4 0 7 2 9 5 2-3 5-5 9-5 6 0 11 5 11 12 0 10-8 18-20 28z" fill="#B5562F" />,
  skin: (
    <>
      <ellipse cx="40" cy="42" rx="16" ry="19" fill="#C98E62" />
      <ellipse cx="24" cy="43" rx="2.6" ry="4" fill="#B97E57" />
      <ellipse cx="56" cy="43" rx="2.6" ry="4" fill="#B97E57" />
      <path d="M33 37h5M42 37h5" stroke="#3B2A22" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="35.5" cy="41" r="1.3" fill={INK} />
      <circle cx="44.5" cy="41" r="1.3" fill={INK} />
      <path d="M36 50c3 2 5 2 8 0" fill="none" stroke="#8A4A2E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M53 22c2-6 8-8 14-6-1 6-6 10-14 6z" fill="#7DB246" />
    </>
  ),
};

export function ConcernArt({ icon, on }: { icon: string | null; on: boolean }) {
  const art = icon ? ART[icon] : null;
  return (
    <span className={`grid h-[76px] w-[76px] place-items-center rounded-full ${on ? "bg-[#2A6A4B]" : "bg-[#E8F0E4]"}`}>
      {art ? (
        <svg viewBox="12 12 56 56" aria-hidden="true" className="h-[76px] w-[76px] overflow-hidden rounded-full">{art}</svg>
      ) : (
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={on ? "#E7C88F" : "#B5562F"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={iconPath(icon ?? "leaf")} />
        </svg>
      )}
    </span>
  );
}
