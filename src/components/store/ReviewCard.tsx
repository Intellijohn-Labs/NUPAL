import Link from "next/link";
import { Stars } from "./Stars";

export type ReviewData = {
  id: string;
  name: string;
  place: string;
  rating: number;
  title: string;
  body: string;
  reply: string | null;
  verified: boolean;
  createdAt: Date;
  // isActive / active false: switched off in admin, so show the name without a link (its page would be a 404)
  product?: { name: string; slug: string; isActive?: boolean } | null;
  concern?: { name: string; slug: string; active?: boolean } | null;
  photoUrl?: string | null;
  videoUrl?: string | null;
};

export function ReviewCard({ r, clamp = false }: { r: ReviewData; clamp?: boolean }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} />
        {r.title && <h3 className="font-sans text-base font-semibold">{r.title}</h3>}
      </div>
      <p className={`mt-2 whitespace-pre-line leading-7 text-[#35514a] ${clamp ? "line-clamp-5" : ""}`}>{r.body}</p>
      <p className="mt-3 text-sm text-muted">
        <span className="font-medium text-ink">{r.name}</span>
        {r.place ? `, ${r.place}` : ""} · {r.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        {r.verified && <span className="ml-2 font-semibold text-[#2e7d4f]">✓ Verified buyer</span>}
      </p>
      {r.product ? (
        r.product.isActive === false ? (
          <span className="mt-1 text-sm font-medium text-sage">{r.product.name}</span>
        ) : (
          <Link href={`/product/${r.product.slug}#reviews`} className="mt-1 text-sm font-medium text-sage hover:underline">
            {r.product.name}
          </Link>
        )
      ) : r.concern ? (
        r.concern.active === false ? (
          <span className="mt-1 text-sm font-medium text-sage">{r.concern.name}</span>
        ) : (
          <Link href={`/concern/${r.concern.slug}`} className="mt-1 text-sm font-medium text-sage hover:underline">
            {r.concern.name}
          </Link>
        )
      ) : null}
      {(r.photoUrl || r.videoUrl) && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {r.photoUrl && (
            <a href={r.photoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Photo shared by ${r.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.photoUrl} alt={`Shared by ${r.name}`} loading="lazy" className="h-20 w-20 rounded-xl object-cover" />
            </a>
          )}
          {r.videoUrl && (
            <a href={r.videoUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-sage underline">Watch their video ↗</a>
          )}
        </div>
      )}
      {r.reply && (
        <div className="mt-3 rounded-xl bg-mist p-3 text-[15px]">
          <p className="mb-1 text-sm font-semibold text-sage-dark">Reply from Nupal Ayurveda</p>
          <p className={`whitespace-pre-line leading-7 ${clamp ? "line-clamp-3" : ""}`}>{r.reply}</p>
        </div>
      )}
    </article>
  );
}
