import Image from "next/image";
import Link from "next/link";
import { Reveal } from "./Reveal";

/** Products named in the “Also loved” line (client corrections, Dec 2026). */
const ALSO_LOVED = [
  { name: "Hridayamrith", href: "/product/hridayamrith" },
  { name: "Chyavanaprasam", href: "/product/chyavanaprasam" },
  { name: "Hairomax", href: "/product/hairomax-capsule" },
];

/**
 * Homepage “A legacy Dr A.P.J. Abdul Kalam honoured”, after the story block (client corrections, Dec 2026).
 * Photo card on the left (on top on phones), the story, three chips, Shop Kamilari / Read Our Story and an “Also loved” line.
 */
export function KalamBand() {
  return (
    <section aria-labelledby="kalam-h" className="pb-14 pt-2 sm:pb-20 sm:pt-4">
      <div className="container-x grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <Reveal from="left">
          <figure className="overflow-hidden rounded-[24px] bg-white p-2.5 shadow-[0_24px_48px_-32px_rgba(55,9,9,.45)] sm:p-3">
            <span className="relative block aspect-[1600/970] overflow-hidden rounded-[18px]">
              <Image
                src="/brand/kalam-nupal-family.webp"
                alt="Dr A.P.J. Abdul Kalam with the Nupal family"
                fill
                sizes="(max-width: 1024px) 92vw, 560px"
                className="object-cover"
              />
            </span>
            <figcaption className="px-2 pb-1 pt-3 text-center text-[13px] text-muted">Dr A.P.J. Abdul Kalam with the Nupal family</figcaption>
          </figure>
        </Reveal>
        <Reveal from="right">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#8A5310]">A legacy worth trusting</p>
          <h2 id="kalam-h" className="mt-1.5 text-[clamp(28px,3.2vw,40px)] leading-tight">A legacy Dr A.P.J. Abdul Kalam honoured</h2>
          <p className="mt-4 text-[16px] leading-8 text-muted sm:text-[17px]">
            In 2014, former President of India Dr A.P.J. Abdul Kalam inaugurated the NKP Vaidyar Ayurvedic Research Foundation, set up in memory of our
            founder. The same care goes into every Nupal formulation.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {["Since 1960", "100+ formulations", "WHO-GMP"].map((c) => (
              <li key={c} className="rounded-full border border-maroon/20 bg-white px-3.5 py-1.5 text-[13px] font-medium text-maroon">{c}</li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/product/kamilari-capsules" className="btn-primary">Shop Kamilari</Link>
            <Link href="/our-story" className="btn-outline">Read Our Story</Link>
          </div>
          <p className="mt-5 text-[14px] text-muted">
            Also loved:{" "}
            {ALSO_LOVED.map((p, i) => (
              <span key={p.href}>
                {i > 0 && <span aria-hidden="true" className="mx-1.5 text-maroon/30">|</span>}
                <Link href={p.href} className="font-medium text-maroon underline-offset-4 hover:underline">{p.name}</Link>
              </span>
            ))}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
