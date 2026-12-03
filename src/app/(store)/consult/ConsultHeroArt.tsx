import Image from "next/image";

const INK = "#1E1A1A";

/** A pointed leaf with a fine vein line, drawn in a 120×120 box. */
function Leaf({ fill, className = "" }: { fill: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={className}>
      <path d="M8 112C6 60 40 14 112 8c4 62-36 104-104 104z" fill={fill} />
      <path d="M8 112L112 8" stroke="#A9C79C" strokeOpacity=".55" strokeWidth=".9" />
    </svg>
  );
}

/** The patient's own little window in the corner of the call (a drawing, not a real person). */
function PatientFace() {
  return (
    <svg viewBox="0 0 60 72" aria-hidden="true" className="h-full w-full">
      <rect width="60" height="72" fill="#F2D8C3" />
      <path d="M10 72c2-13 10-19 20-19s18 6 20 19z" fill="#B5562F" />
      <rect x="26" y="40" width="8" height="14" fill="#C98F68" />
      <path d="M16 52c-3-16-2-27 3-33 3-4 7-6 11-6s8 2 11 6c5 6 6 17 3 33z" fill={INK} />
      <ellipse cx="30" cy="33" rx="10.5" ry="12.5" fill="#D9A27C" />
      <path d="M19.5 31c0-9 5-14 10.5-14s10.5 5 10.5 14c-2.5-4-6-6.5-10.5-6.5s-8 2.5-10.5 6.5z" fill={INK} />
      <circle cx="30" cy="25.5" r="1.1" fill="#B4532F" />
      <circle cx="26" cy="33" r="1.1" fill={INK} />
      <circle cx="34" cy="33" r="1.1" fill={INK} />
      <path d="M27 38.5c2 1.5 4 1.5 6 0" fill="none" stroke="#8A4A2E" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Consult Our Doctor banner art: a video call on a tablet, with the doctor's real photo from Admin → Doctors
 * on screen, the patient in the corner and the call buttons below.
 */
export function ConsultHeroArt({ doctor }: { doctor: { name: string; qualifications: string; photo: string | null } | null }) {
  return (
    <div className="relative mx-auto w-full max-w-[470px]">
      {/* concentric circles behind the call, running off the banner */}
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 aspect-square w-[135%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1F5B3F]" />
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 aspect-square w-[98%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#236545]" />
      <Leaf fill="#2F7A48" className="absolute -right-[14%] -top-[6%] w-[30%] opacity-80" />
      <Leaf fill="#3F8A3E" className="absolute -bottom-[8%] -left-[12%] w-[26%] rotate-180 opacity-70" />

      <div className="relative rounded-[28px] bg-[#0F3626] p-3 shadow-[0_40px_70px_-30px_rgba(0,0,0,.7)] ring-1 ring-white/10 sm:p-4">
        <div className="relative aspect-[5/4] overflow-hidden rounded-[20px] bg-[#DCEBDD]">
          {doctor?.photo ? (
            <Image src={doctor.photo} alt={`${doctor.name} on a video call`} fill sizes="(min-width: 1024px) 440px, 90vw" className="object-cover object-top" priority />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center font-display text-6xl text-[#174D36]/40">Nupal</span>
          )}
          <span className="absolute right-3 top-3 aspect-[5/6] w-[24%] overflow-hidden rounded-xl ring-2 ring-white/90 shadow-lg">
            <PatientFace />
          </span>
          {doctor && (
            <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-[#0F3626]/90 px-3 py-1.5 text-[12.5px] font-medium text-white backdrop-blur">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#84B641] shadow-[0_0_0_3px_rgba(132,182,65,.3)]" />
              {doctor.name} <span className="text-white/40">|</span> {doctor.qualifications || "BAMS"}
            </span>
          )}
        </div>
        <div aria-hidden="true" className="flex items-center justify-center gap-3 pt-3 sm:pt-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2A6A4B]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 7h12v10H3zM15 11l6-3v8l-6-3z" /></svg>
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2A6A4B]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D2452F]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M3 14.5c5-4.7 13-4.7 18 0l-2.4 2.4-3.3-1.6v-2.6a10 10 0 0 0-6.6 0v2.6l-3.3 1.6z" /></svg>
          </span>
        </div>
      </div>
    </div>
  );
}
