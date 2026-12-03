"use client";

import { useActionState, useState } from "react";
import { submitStory, type StoryState } from "./actions";

type Option = { value: string; label: string };
const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Write a review or share your story (one form for both). */
export function StoryForm({ products, concerns }: { products: Option[]; concerns: Option[] }) {
  const [state, action, pending] = useActionState<StoryState, FormData>(submitStory, null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);

  if (state?.ok) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center shadow-[0_20px_50px_-30px_rgba(23,77,54,.5)]">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-sage text-white">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <p className="font-display text-2xl text-forest">Thank you!</p>
        <p className="text-muted">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(23,77,54,.5)] sm:p-7">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="st-name" className="label">Your name</label>
          <input id="st-name" name="name" autoComplete="given-name" required maxLength={60} className="field" placeholder="A first name is fine" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="st-place" className="label">City</label>
          <input id="st-place" name="place" autoComplete="address-level2" maxLength={60} className="field" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="st-about" className="label">Medicine or concern</label>
        <select id="st-about" name="about" required defaultValue="" className="field">
          <option value="" disabled>Choose one</option>
          <optgroup label="Health concerns">
            {concerns.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </optgroup>
          <optgroup label="Medicines">
            {products.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </optgroup>
        </select>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="label mb-1">Your rating</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" required />
              <span className="sr-only">{n} star{n > 1 ? "s" : ""}</span>
              <svg width="32" height="32" viewBox="0 0 24 24" fill={(hover || rating) >= n ? "#C9A45C" : "#E3DCCD"} aria-hidden="true" className="transition-transform hover:scale-110">
                <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" />
              </svg>
            </label>
          ))}
          <span className="ml-2 text-sm text-muted">{LABELS[hover || rating]}</span>
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="st-body" className="label">Your story</label>
        <textarea id="st-body" name="body" required minLength={15} maxLength={2000} rows={4} className="field h-auto py-3" placeholder="How did it help you? How long have you used it?" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="st-photo" className="label">Add a photo <span className="font-normal text-muted">(optional)</span></label>
          <input id="st-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="text-sm file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium" />
          <p className="text-[12.5px] text-muted">JPG, PNG or WebP, up to 6 MB.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="st-video" className="label">Video link <span className="font-normal text-muted">(optional)</span></label>
          <input id="st-video" name="videoUrl" type="url" inputMode="url" placeholder="YouTube or Google Drive link" className="field" />
        </div>
      </div>
      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 shrink-0 accent-[#567459]" />
        <span>I agree to my story being shown on the website</span>
      </label>
      {state && !state.ok && <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">{state.message}</p>}
      <button className="btn-primary self-start" disabled={pending}>{pending ? "Sending…" : "Share My Story"}</button>
    </form>
  );
}
