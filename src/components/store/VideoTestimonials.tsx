"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { parseVideo, youtubeThumb } from "@/lib/video";
import { Reveal } from "./Reveal";

export type VideoItem = { id: string; name: string; place: string; quote: string; videoUrl: string; thumbnail: string | null; vertical: boolean; product: { name: string; slug: string } | null; concern?: string };

const TINTS = ["#F2D8C3", "#D0C3E3", "#BCD2E6"];

/** `card`: Success Stories style – wide video on a white tile, small details pop-up from the i. */
function VideoCard({ t, onPlay, card = false, tint = 0 }: { t: VideoItem; onPlay: () => void; card?: boolean; tint?: number }) {
  const [info, setInfo] = useState(false);
  const p = parseVideo(t.videoUrl)!;
  const cover = t.thumbnail || (p.kind === "youtube" ? youtubeThumb(p.id) : null);
  const hasInfo = !!(t.name || t.place || t.quote || t.product);

  return (
    <figure
      className={`group relative overflow-hidden ${card ? "aspect-video rounded-xl" : "aspect-video rounded-2xl bg-forest shadow-[0_20px_40px_-30px_rgba(35,64,46,.7)]"}`}
      style={card ? { background: TINTS[tint % TINTS.length] } : undefined}
    >
      <button type="button" onClick={onPlay} className="absolute inset-0 block h-full w-full" aria-label={`Play ${t.name}’s video`}>
        {cover ? (
          // object-cover also trims the black bars YouTube adds to its thumbnails
          <img
            src={cover}
            alt=""
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-700 group-hover:scale-105`}
          />
        ) : (
          <video src={(p as { url: string }).url} preload="metadata" muted playsInline className="h-full w-full object-cover" />
        )}
        <span className={`absolute inset-0 transition-colors ${card ? "group-hover:bg-black/10" : "bg-black/10 group-hover:bg-black/20"}`} />
        <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-lg transition-transform duration-300 group-hover:scale-110">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#1F3D2B" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </button>

      {hasInfo && (
        <>
          {card ? (
            <div
              id={`info-${t.id}`}
              className={`absolute inset-x-2 top-[9%] rounded-lg bg-[#174D36] px-4 py-3 pr-10 text-[12.5px] leading-relaxed text-[#d6e2d6] shadow-[0_14px_30px_-14px_rgba(0,0,0,.6)] transition-all duration-200 ${info ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1 opacity-0"}`}
              aria-hidden={!info}
            >
              <p className="mb-1 text-[13px] font-semibold text-white">{[t.name, t.place].filter(Boolean).join(", ")}</p>
              {t.concern && <p>Concern: {t.concern}</p>}
              {t.product && (
                <p>
                  Medicine used:{" "}
                  <Link href={`/product/${t.product.slug}`} tabIndex={info ? 0 : -1} className="text-[#E7C88F] hover:underline">{t.product.name}</Link>
                </p>
              )}
              {t.quote && <p className="mt-1 line-clamp-3 text-[#E7C88F]">“{t.quote}”</p>}
            </div>
          ) : (
          <div
              id={`info-${t.id}`}
              className={`absolute inset-0 flex flex-col justify-end gap-1.5 bg-forest/90 p-5 pr-14 text-cream transition-opacity duration-300 ${info ? "opacity-100" : "pointer-events-none opacity-0"}`}
              aria-hidden={!info}
            >
              {t.name && <p className="font-display text-xl leading-tight">{t.name}</p>}
              {t.place && <p className="text-sm text-[#c9d4c8]">{t.place}</p>}
              {t.quote && <p className="mt-1 line-clamp-3 text-[15px] leading-6">“{t.quote}”</p>}
              {t.product && (
                <Link href={`/product/${t.product.slug}`} tabIndex={info ? 0 : -1} className="mt-1 self-start text-sm font-medium text-gold hover:underline">
                  {t.product.name} →
                </Link>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setInfo((v) => !v)}
            aria-expanded={info}
            aria-controls={`info-${t.id}`}
            aria-label={info ? "Hide details" : `About ${t.name}’s video`}
            className="absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center rounded-full"
          >
            <span className={`flex items-center justify-center rounded-full bg-white/95 font-serif font-semibold text-forest shadow ${card ? "h-7 w-7 text-[14px]" : "h-8 w-8 text-[15px] italic"}`}>
              {info ? "✕" : "i"}
            </span>
          </button>
        </>
      )}
    </figure>
  );
}

type Props = {
  items: VideoItem[];
  /** Homepage: show this many, then a “View all stories” link. Stories page: leave empty. */
  limit?: number;
  /** Stories page: show this many at first, then a “Show more” button. */
  step?: number;
  heading?: boolean;
  /** Success Stories: name, city · concern and a medicine button under each video. */
  captions?: boolean;
};

export function VideoTestimonials({ items, limit, step, heading = true, captions = false }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState<VideoItem | null>(null);
  const [shown, setShown] = useState(step ?? Infinity);
  const all = items.filter((i) => parseVideo(i.videoUrl));
  if (!all.length) return null;
  const cap = limit ?? shown;
  const valid = all.slice(0, cap);

  const open = (i: VideoItem) => {
    setPlaying(i);
    dialog.current?.showModal();
  };
  const close = () => {
    dialog.current?.close();
    setPlaying(null);
  };
  const v = playing ? parseVideo(playing.videoUrl) : null;

  return (
    <section aria-labelledby={heading ? "stories" : undefined} aria-label={heading ? undefined : "Customer videos"} className={`overflow-hidden ${heading ? "py-20 sm:py-24" : "pb-16"}`}>
      <div className={`container-x ${captions ? "max-w-[1600px]" : ""}`}>
        {heading && (
          <Reveal className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-brick">Customer stories</p>
            <h2 id="stories" className="mt-1.5 text-[clamp(30px,3.6vw,46px)] leading-tight">In their own words</h2>
          </Reveal>
        )}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {valid.map((t, i) => (
            <Reveal key={t.id} index={i % 3} from="zoom" className="w-[85vw] max-w-[420px] shrink-0 snap-center sm:w-auto sm:max-w-none">
              {captions ? (
                <div className="flex h-full flex-col rounded-2xl bg-white p-2 shadow-[0_5px_0_#E6E1D3,0_24px_40px_-32px_rgba(0,0,0,.4)]">
                  <VideoCard t={t} onPlay={() => open(t)} card tint={i} />
                  <div className="flex flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-2 pb-1.5 pt-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-semibold leading-tight text-forest">{t.name}</p>
                      <p className="text-[13px] text-muted">{[t.place, t.concern].filter(Boolean).join(" | ")}</p>
                    </div>
                    {t.product ? (
                      <Link href={`/product/${t.product.slug}`} className="shrink-0 rounded-full bg-[#3A7D44] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#2f6a39]">{t.product.name}</Link>
                    ) : (
                      <Link href="/consult" className="shrink-0 rounded-full border border-forest px-4 py-2 text-[13px] font-medium text-forest hover:bg-[#EAF2E7]">Ask our doctor</Link>
                    )}
                  </div>
                </div>
              ) : (
                <VideoCard t={t} onPlay={() => open(t)} />
              )}
            </Reveal>
          ))}
        </div>
        {limit != null && all.length > limit && (
          <div className="mt-10 text-center">
            <Link href="/success-stories#stories" className="btn-outline">View all stories ({all.length})</Link>
          </div>
        )}
        {limit == null && all.length > valid.length && (
          <div className="mt-10 text-center">
            <button type="button" className="btn-outline" onClick={() => setShown((n) => n + (step ?? 9))}>
              Show more stories ({all.length - valid.length} more)
            </button>
          </div>
        )}
      </div>

      <dialog
        ref={dialog}
        onClose={() => setPlaying(null)}
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto overflow-visible bg-transparent p-0 backdrop:bg-black/80"
        aria-label={playing ? `${playing.name}’s video` : "Video"}
      >
        {playing && v && (
          <div className="relative">
            <button type="button" onClick={close} className="absolute -top-12 right-0 flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium">
              Close ✕
            </button>
            <div className="aspect-video w-[min(94vw,960px)] overflow-hidden rounded-2xl bg-black">
              {v.kind === "youtube" ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1`}
                  title={`${playing.name}’s video`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="h-full w-full"
                />
              ) : (
                <video src={v.url} controls autoPlay playsInline className="h-full w-full" />
              )}
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
