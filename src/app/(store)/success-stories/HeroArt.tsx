/**
 * Success Stories banner art: drawn stand-ins for customers (an arch portrait and two round avatars) on
 * concentric circles, with soft leaves. Replace with real photos (with consent) when the client sends them.
 */

const INK = "#1E1A1A";

/** A pointed leaf with a fine vein line, drawn in a 120×120 box. */
function Leaf({ fill, className = "", vein = "#A9C79C" }: { fill: string; className?: string; vein?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={className}>
      <path d="M8 112C6 60 40 14 112 8c4 62-36 104-104 104z" fill={fill} />
      <path d="M8 112L112 8" stroke={vein} strokeOpacity=".55" strokeWidth=".9" />
    </svg>
  );
}

/** Small round faces for the "Stories from…" card. */
function MiniFace({ bg, top, skin, hair }: { bg: string; top: string; skin: string; hair: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="h-8 w-8 rounded-full ring-2 ring-white">
      <circle cx="20" cy="20" r="20" fill={bg} />
      <path d="M6 40c1-8 7-12 14-12s13 4 14 12z" fill={top} />
      <path d={hair} fill={INK} />
      <ellipse cx="20" cy="18" rx="7" ry="8" fill={skin} />
      <path d="M13 15c1-5 4-7 7-7s6 2 7 7c-2-2-4-3-7-3s-5 1-7 3z" fill={INK} />
      <circle cx="17.3" cy="18.5" r=".9" fill={INK} />
      <circle cx="22.7" cy="18.5" r=".9" fill={INK} />
    </svg>
  );
}

export function HeroArt() {
  return (
    <div className="relative mx-auto w-full max-w-[440px] lg:max-w-[460px]">
      {/* concentric circles behind the people, running off the banner */}
      <div aria-hidden="true" className="absolute left-[51%] top-[52%] aspect-square w-[138%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1F5B3F]" />
      <div aria-hidden="true" className="absolute left-[51%] top-[52%] aspect-square w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#236545]" />
      <Leaf fill="#2F7A48" className="absolute -right-[16%] top-0 w-[32%] opacity-80" />

      <svg viewBox="0 0 370 400" role="img" aria-label="Illustration of Nupal customers" className="relative w-full">
        <defs>
          <clipPath id="ss-arch"><path d="M87 106.5a91.5 91.5 0 0 1 183 0V295H87z" /></clipPath>
          <clipPath id="ss-man"><circle cx="317" cy="107" r="45" /></clipPath>
          <clipPath id="ss-woman"><circle cx="296" cy="237" r="41" /></clipPath>
        </defs>

        {/* arch portrait */}
        <path d="M87 106.5a91.5 91.5 0 0 1 183 0V295H87z" fill="#F2D8C3" />
        <g clipPath="url(#ss-arch)">
          <path d="M110 275c-10-70-12-122 0-152 15-30 40-37 68-37s53 7 68 37c12 30 10 82 0 152z" fill={INK} />
          <rect x="165" y="200" width="26" height="52" fill="#C98F68" />
          <ellipse cx="178" cy="163" rx="49" ry="54" fill="#D9A27C" />
          <path d="M124 168c-3-48 22-72 54-72s57 24 54 72c-6-16-18-24-32-25h-44c-14 1-26 9-32 25z" fill={INK} />
          <circle cx="178" cy="150" r="3.2" fill="#B4532F" />
          <circle cx="157" cy="168" r="3.4" fill={INK} />
          <circle cx="199" cy="168" r="3.4" fill={INK} />
          <path d="M162 192c10 8 22 8 32 0" fill="none" stroke="#8A4A2E" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="178" cy="318" rx="104" ry="78" fill="#3A7D44" />
        </g>

        {/* man with glasses */}
        <circle cx="317" cy="107" r="47" fill="#174D36" />
        <g clipPath="url(#ss-man)">
          <circle cx="317" cy="107" r="45" fill="#BFD6EA" />
          <path d="M275 160c3-22 20-33 42-33s39 11 42 33z" fill="#B5562F" />
          <rect x="310" y="112" width="14" height="18" fill="#B97E57" />
          <ellipse cx="317" cy="102" rx="20" ry="23" fill="#C98E62" />
          <path d="M296 96c-2-17 8-26 21-26s23 9 21 26c-4-7-12-10-21-10s-17 3-21 10z" fill="#3B2A22" />
          <circle cx="309" cy="102" r="6" fill="none" stroke={INK} strokeWidth="2" />
          <circle cx="325" cy="102" r="6" fill="none" stroke={INK} strokeWidth="2" />
          <path d="M315 102h4" stroke={INK} strokeWidth="2" />
          <path d="M309 114c5 3 11 3 16 0" fill="none" stroke="#3B2A22" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* woman with a bindi */}
        <circle cx="296" cy="237" r="43" fill="#174D36" />
        <g clipPath="url(#ss-woman)">
          <circle cx="296" cy="237" r="41" fill="#D6CBEA" />
          <path d="M273 282c-4-30-4-50 2-62 5-11 12-16 21-16s16 5 21 16c6 12 6 32 2 62z" fill={INK} />
          <path d="M258 285c3-20 18-30 38-30s35 10 38 30z" fill="#23583C" />
          <ellipse cx="296" cy="236" rx="16" ry="19" fill="#C8906C" />
          <path d="M279 232c0-14 8-22 17-22s17 8 17 22c-3-7-9-11-17-11s-14 4-17 11z" fill={INK} />
          <path d="M296 210v9" stroke="#3a2a22" strokeWidth="1" />
          <circle cx="296" cy="227" r="1.8" fill="#B4532F" />
          <circle cx="290" cy="236" r="1.6" fill={INK} />
          <circle cx="302" cy="236" r="1.6" fill={INK} />
          <path d="M291 245c3 2 7 2 10 0" fill="none" stroke="#8A4A2E" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </svg>

      <div className="absolute left-[4%] top-[79%] flex w-[64%] min-w-[230px] items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[13px] leading-snug text-[#1D2A22] shadow-[0_18px_40px_-18px_rgba(0,0,0,.55)]">
        <span className="flex shrink-0 -space-x-2" aria-hidden="true">
          <MiniFace bg="#F2D8C3" top="#3A7D44" skin="#D9A27C" hair="M12 28c-2-10-1-16 2-20h12c3 4 4 10 2 20z" />
          <MiniFace bg="#BFD6EA" top="#B5562F" skin="#C98E62" hair="" />
          <MiniFace bg="#D6CBEA" top="#23583C" skin="#C8906C" hair="M13 27c-2-8-1-13 2-17h10c3 4 4 9 2 17z" />
        </span>
        Stories from Kochi, Dubai, Bangalore and beyond
      </div>
    </div>
  );
}
