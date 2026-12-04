import Link from "next/link";
import { Logo } from "./Logo";
import { PLATFORMS, SocialIcon } from "./SocialIcon";

type Props = {
  concerns?: { name: string; slug: string }[];
  pages: { title: string; slug: string }[];
  settings: { legalName: string; address: string; phone: string; email: string; customerCareHours: string; footerLegal?: string };
  socials: { id: string; platform: string; label: string; url: string }[];
};

export function Footer({ pages, settings, socials }: Props) {
  return (
    <footer className="relative mt-12 bg-[#0F3A28] pb-24 text-cream lg:pb-0">
      <div className="container-x grid grid-cols-2 gap-x-6 gap-y-10 py-14 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="col-span-2 flex flex-col items-start gap-4 lg:col-span-1">
          <Logo light className="h-12 w-auto" />
          <p className="text-[15px] text-[#c9d4c8]">Rooted in Ayurveda. Committed to your wellbeing.</p>
          <p className="text-[15px] leading-7 text-[#c9d4c8]">
            {settings.legalName && (
              <>
                {settings.legalName}
                <br />
              </>
            )}
            {settings.address}
          </p>
          <p className="text-[15px] leading-7 text-[#c9d4c8]">
            {settings.phone && <>Ph: {settings.phone}<br /></>}
            {settings.customerCareHours && <>Customer care: {settings.customerCareHours}<br /></>}
            {settings.email && <a className="underline" href={`mailto:${settings.email}`}>{settings.email}</a>}
          </p>
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="NUPAL on social media">
              {socials.map((s) => {
                const name = `${PLATFORMS[s.platform] ?? s.platform}${s.label ? ` – ${s.label}` : ""}`;
                return (
                  <li key={s.id}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${name} (opens in a new tab)`}
                      title={name}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-cream transition-colors hover:bg-leaf hover:text-forest"
                    >
                      <SocialIcon platform={s.platform} />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-gold">Shop</h2>
          <ul className="grid gap-2 text-[15px] text-[#c9d4c8]">
            <li><Link href="/shop" className="hover:text-white">All Products</Link></li>
            <li><Link href="/concerns" className="hover:text-white">Shop by Concern</Link></li>
            <li><Link href="/shop?best=1" className="hover:text-white">Bestsellers</Link></li>
            <li><Link href="/success-stories" className="hover:text-white">Success Stories</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-gold">Explore</h2>
          <ul className="grid gap-2 text-[15px] text-[#c9d4c8]">
            <li><Link href="/our-story" className="hover:text-white">Our Story</Link></li>
            <li><Link href="/quality-research" className="hover:text-white">Quality &amp; Research</Link></li>
            <li><Link href="/success-stories#reviews" className="hover:text-white">Customer Reviews</Link></li>
            <li><Link href="/consult" className="hover:text-white">Consultation</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-gold">Support &amp; information</h2>
          <ul className="grid gap-2 text-[15px] text-[#c9d4c8]">
            <li><Link href="/track" className="hover:text-white">Track your order</Link></li>
            <li><Link href="/pay-for-services" className="hover:text-white">Pay for services</Link></li>
            {pages.map((p) => (
              <li key={p.slug}><Link href={p.slug === "about-us" ? "/our-story" : `/${p.slug}`} className="hover:text-white">{p.title}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="container-x">
        <div className="border-t border-white/15 pb-6 pt-5 text-xs leading-relaxed text-[#9fb0a4]">
          <p>
            © {new Date().getFullYear()} NUPAL Remedies. All rights reserved.
            {settings.footerLegal ? ` ${settings.footerLegal}` : ""}
          </p>
          <p className="mt-4 border-t border-white/10 pt-4 text-center">
            Developed by{" "}
            <a href="https://leadsndeals.com" target="_blank" rel="noopener noreferrer" className="font-medium text-[#cfdcd2] underline-offset-2 hover:text-white hover:underline">
              Leadsndeals Intelligent Automations
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
