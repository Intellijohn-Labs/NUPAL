"use server";

import { z } from "zod";
import { after } from "next/server";
import { db } from "@/lib/db";
import { saveImage } from "@/lib/storage";
import { sendMail } from "@/lib/mailer";
import { getSettings } from "@/lib/settings";

export type StoryState = { ok: boolean; message: string } | null;

const VIDEO_MSG = "Enter a full video link (starting with https://), or leave it empty.";
// photo types shown on the form; SVG and others are refused (an SVG can carry script)
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
// flood guard: at most this many stories from the form per hour, site-wide
const MAX_PER_HOUR = 15;

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name (a first name is fine).").max(60),
  place: z.string().trim().max(60).optional(),
  about: z.string().regex(/^(p|c):[\w-]+$/, "Choose the medicine or concern."),
  rating: z.coerce.number().int().min(1, "Choose a star rating.").max(5, "Choose a star rating."),
  body: z.string().trim().min(15, "Please write at least a sentence about your experience.").max(2000),
  // web links only: no javascript:/data: links, which would end up as clickable links in admin, emails and the site
  videoUrl: z
    .union([z.literal(""), z.string().trim().max(300).url(VIDEO_MSG).regex(/^https?:\/\/[^\s/]+\.[^\s]+$/i, VIDEO_MSG)])
    .optional(),
  consent: z.literal("on", { errorMap: () => ({ message: "Please tick the box to agree to your story being shown." }) }),
  website: z.string().optional(), // honeypot
});

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Success Stories form: a star rating and story about a medicine or a health concern, with an optional photo
 * and video link. Saved as a review waiting for approval (Admin → Reviews); info@ gets an email.
 */
export async function submitStory(_prev: StoryState, form: FormData): Promise<StoryState> {
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.website) return { ok: true, message: "Thank you! We’ll read your story soon." };

  const [kind, id] = d.about.split(":") as ["p" | "c", string];
  const product = kind === "p" ? await db.product.findFirst({ where: { id, isActive: true }, select: { id: true, name: true } }) : null;
  const concern = kind === "c" ? await db.concern.findFirst({ where: { id, active: true }, select: { id: true, name: true } }) : null;
  if (!product && !concern) return { ok: false, message: "Choose the medicine or concern from the list." };

  // cheap checks before anything is uploaded or emailed (stories from this form are the reviews saved with consent)
  const hourAgo = new Date(Date.now() - 3_600_000);
  const [sameStory, lastHour] = await Promise.all([
    db.review.findFirst({ where: { consent: true, name: d.name, body: d.body, createdAt: { gte: new Date(Date.now() - 86_400_000) } }, select: { id: true } }),
    db.review.count({ where: { consent: true, createdAt: { gte: hourAgo } } }),
  ]);
  if (sameStory) return { ok: true, message: "Thank you! We already have your story and will read it soon." };
  if (lastHour >= MAX_PER_HOUR) return { ok: false, message: "We’re receiving a lot of stories right now. Please try again in an hour." };

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (!PHOTO_TYPES.has(photo.type)) return { ok: false, message: "Add the photo as a JPG, PNG or WebP image." };
    try {
      photoUrl = await saveImage(photo, "stories");
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }

  const r = await db.review.create({
    data: {
      productId: product?.id ?? null,
      concernId: concern?.id ?? null,
      name: d.name,
      place: d.place ?? "",
      rating: d.rating,
      body: d.body,
      photoUrl,
      videoUrl: d.videoUrl || null,
      consent: true,
    },
  });

  // let the team know there's something to check
  after(async () => {
    const s = await getSettings();
    const to = s.email || process.env.SMTP_USER;
    if (!to) return;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://nupal-amber.vercel.app").replace(/\/$/, "");
    await sendMail({
      to,
      subject: `New success story from ${d.name} – please review`,
      text: `${d.name}${d.place ? `, ${d.place}` : ""} – ${product?.name ?? concern?.name} – ${d.rating}★\n\n${d.body}\n\n${photoUrl ? `Photo: ${photoUrl}\n` : ""}${d.videoUrl ? `Video: ${d.videoUrl}\n` : ""}\nApprove or hide it: ${site}/admin/reviews`,
      html: `<p><b>${esc(d.name)}</b>${d.place ? `, ${esc(d.place)}` : ""} · ${esc(product?.name ?? concern?.name ?? "")} · ${"★".repeat(d.rating)}</p><p style="white-space:pre-line">${esc(d.body)}</p>${photoUrl ? `<p><a href="${photoUrl}">Photo</a></p>` : ""}${d.videoUrl ? `<p><a href="${esc(d.videoUrl)}">Video</a></p>` : ""}<p><a href="${site}/admin/reviews">Approve or hide it in the admin panel</a> (review id ${r.id})</p>`,
    });
  });

  return { ok: true, message: "Thank you for sharing! Our team will read your story and add it to the website soon." };
}
