"use client";

import { useState } from "react";
import { saveBlock } from "@/app/admin/(panel)/pages/block-actions";
import { BLOCK_LABELS, type DuoData, type HeroData, type FounderData, type CardsData, type GalleryData, type IntroData, type Logo, type LogosData, type MessageData, type PeopleData, type Person, type StatsData, type TextData, type TimelineData, type UnitData, type CertsData } from "@/lib/blocks";
import { ImageField } from "./ImageField";
import { VideoField } from "./VideoField";
import { PdfField } from "./PdfField";
import { SubmitButton } from "./ui";

type Block = { id: string; type: string; title: string; anchor: string; data: unknown };

let seq = 0;
const key = () => `k${Date.now().toString(36)}${seq++}`;

export function BlockEditor({ block, pageSlug }: { block: Block; pageSlug: string }) {
  const d = (block.data ?? {}) as Record<string, unknown>;
  const label = BLOCK_LABELS[block.type]?.name ?? block.type;

  return (
    <form action={saveBlock.bind(null, block.id)} className="flex flex-col gap-4">
      {block.type === "hero" ? (
        <input type="hidden" name="title" value="" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label htmlFor={`t-${block.id}`} className="a-label">Section title</label>
            <input id={`t-${block.id}`} name="title" defaultValue={block.title} placeholder={block.type === "text" ? "e.g. About NUPAL (optional)" : ""} className="a-input" />
          </div>
          {block.anchor && <p className="a-help pb-3">Link to this section: <code>/{pageSlug}#{block.anchor}</code></p>}
        </div>
      )}

      {block.type === "hero" && <HeroFields d={d as HeroData} />}

      {block.type === "intro" && <IntroFields d={d as IntroData} />}
      {block.type === "founder" && <FounderFields d={d as FounderData} />}
      {block.type === "duo" && (
        <>
          <div><label className="a-label">Small line above the title (optional)</label><input name="eyebrow" defaultValue={(d as DuoData).eyebrow ?? ""} placeholder="e.g. Vision & mission" className="a-input" /></div>
          <SimpleRows
            noun="card"
            cols={[{ key: "title", label: "Card title", ph: "A vision that transcended time" }, { key: "text", label: "Text", ph: "Two or three sentences", long: true }]}
            initial={((d as DuoData).cards ?? []) as Record<string, string>[]}
            help="Two cards side by side. The second one is shown on dark green."
          />
        </>
      )}
      {block.type === "stats" && (
        <SimpleRows
          noun="number"
          cols={[{ key: "value", label: "Number", w: "110px", ph: "50" }, { key: "suffix", label: "After it", w: "80px", ph: "+" }, { key: "label", label: "Label", ph: "Years of practice" }]}
          initial={((d as StatsData).stats ?? []).map((s) => ({ value: String(s.value), suffix: s.suffix, label: s.label }))}
          help="Numbers count up when visitors scroll to them. Up to 4 look best."
        />
      )}
      {block.type === "timeline" && (
        <SimpleRows
          noun="milestone"
          cols={[{ key: "year", label: "Year", w: "100px", ph: "1965" }, { key: "title", label: "Title", ph: "NUPAL founded in Kochi" }, { key: "text", label: "Short text", ph: "Optional", long: true }]}
          initial={((d as TimelineData).items ?? []) as Record<string, string>[]}
          help="Shown in order, oldest first."
        />
      )}
      {block.type === "cards" && (
        <>
          <div>
            <label className="a-label">Intro (optional)</label>
            <textarea name="intro" rows={2} defaultValue={(d as CardsData).intro ?? ""} className="a-textarea" />
          </div>
          <SimpleRows
            noun="card"
            cols={[{ key: "title", label: "Title", ph: "Authentic formulations" }, { key: "text", label: "Text", ph: "One or two sentences", long: true }]}
            initial={((d as CardsData).cards ?? []) as Record<string, string>[]}
            help="Cards are numbered 01, 02, 03… automatically. 3 or 4 look best."
          />
        </>
      )}
      {block.type === "text" && <TextFields d={d as TextData} />}
      {block.type === "message" && <MessageFields d={d as MessageData} />}
      {block.type === "people" && <Rows kind="people" initial={((d as PeopleData).people ?? []) as Person[]} />}
      {block.type === "logos" && <Rows kind="logos" initial={((d as LogosData).logos ?? []) as Logo[]} />}
      {block.type === "gallery" && (
        <div>
          <p className="a-label">Photos</p>
          <ImageField name="images" folder="pages" maxSide={2000} existing={(d as GalleryData).images ?? []} help="Certificates or event photos. Visitors can tap to see them full size." />
        </div>
      )}
      {block.type === "unit" && <UnitFields d={d as UnitData} />}
      {block.type === "certs" && (
        <div>
          <p className="a-label">Certificates PDF</p>
          <PdfField name="pdf" initial={(d as CertsData).pdf ?? ""} />
        </div>
      )}
      <div><SubmitButton>Save {label.toLowerCase()} section</SubmitButton></div>
    </form>
  );
}

const MD_HELP = "Leave a blank line between paragraphs. **bold**, - bullet points, [link text](https://…).";

/** Our Story banner words. Empty fields fall back to the wording from the team's design. */
function HeroFields({ d }: { d: HeroData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div>
          <label className="a-label">Small line above the headline</label>
          <input name="eyebrow" defaultValue={d.eyebrow ?? ""} placeholder="Our story | Since 1960" className="a-input" />
        </div>
        <div>
          <label className="a-label">Headline</label>
          <textarea name="headline" rows={2} defaultValue={d.headline ?? ""} placeholder={"Six Decades of\nAyurveda from Kochi."} className="a-textarea" />
          <p className="a-help">Each line is shown exactly as typed (press Enter for a new line). The last line is shown in cream. Two short lines look best.</p>
        </div>
        <div>
          <label className="a-label">Text under the headline</label>
          <textarea name="text" rows={3} defaultValue={d.text ?? ""} placeholder="From a research centre in Kochi to formulations trusted in homes and clinics…" className="a-textarea" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <div><label className="a-label">First button</label><input name="cta1Label" defaultValue={d.cta1Label ?? ""} placeholder="Shop Bestsellers" className="a-input" /></div>
          <div><label className="a-label">First button link</label><input name="cta1Href" defaultValue={d.cta1Href ?? ""} placeholder="#bestsellers" className="a-input" /></div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div><label className="a-label">Second button</label><input name="cta2Label" defaultValue={d.cta2Label ?? ""} placeholder="Book a Consultation" className="a-input" /></div>
          <div><label className="a-label">Second button link</label><input name="cta2Href" defaultValue={d.cta2Href ?? ""} placeholder="/consult" className="a-input" /></div>
        </div>
        <p className="a-help">
          Links: a page such as <code>/consult</code> or <code>/shop</code>, or <code>#bestsellers</code> for the products further down this page. Leave a button empty to hide it.
          The founder photo and the Vaidyavachaspathy badge are edited in the Founder section.
        </p>
        <div>
          <p className="a-label">Banner photo (Alopecia page)</p>
          <ImageField name="image" folder="pages" maxSide={1600} multiple={false} existing={d.image ? [d.image] : []} help="Shown inside the arch on the right. An upright (portrait) photo fits best; it is trimmed to the arch shape. Leave empty for the drawn picture. Our Story uses the Founder photo instead." />
        </div>
      </div>
    </div>
  );
}

function TextFields({ d }: { d: TextData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <label className="a-label" htmlFor="body">Text</label>
        <textarea name="body" rows={10} defaultValue={d.body ?? ""} className="a-textarea" />
        <p className="a-help">{MD_HELP}</p>
      </div>
      <div className="flex flex-col gap-3">
        <div><p className="a-label">Photo (optional)</p><ImageField name="image" folder="pages" multiple={false} existing={d.image ? [d.image] : []} /></div>
        <div>
          <label className="a-label">Photo position</label>
          <select name="imageSide" defaultValue={d.imageSide ?? "right"} className="a-input"><option value="right">Right of the text</option><option value="left">Left of the text</option></select>
        </div>
      </div>
    </div>
  );
}

function MessageFields({ d }: { d: MessageData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
      <div className="flex flex-col gap-3">
        <div><p className="a-label">Photo</p><ImageField name="photo" folder="pages" multiple={false} existing={d.photo ? [d.photo] : []} help="Portrait photo" /></div>
        <div><label className="a-label">Name</label><input name="name" defaultValue={d.name ?? ""} className="a-input" /></div>
        <div><label className="a-label">Role</label><input name="role" defaultValue={d.role ?? ""} placeholder="e.g. Chairman" className="a-input" /></div>
        <div>
          <label className="a-label">Short quote (optional)</label>
          <textarea name="quote" rows={3} defaultValue={d.quote ?? ""} className="a-textarea" />
          <p className="a-help">One or two lines shown on the Our Story page. The full message opens under “Read the full message”. Empty: the first sentence is used.</p>
        </div>
      </div>
      <div>
        <label className="a-label">Message</label>
        <textarea name="body" rows={14} defaultValue={d.body ?? ""} className="a-textarea" />
        <p className="a-help">{MD_HELP}</p>
      </div>
    </div>
  );
}

type Row = { k: string; name: string; role?: string; qual?: string; focus?: string; bio?: string; url?: string; img?: string | null };

function Rows({ kind, initial }: { kind: "people" | "logos" | "photos"; initial: (Person | Logo)[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((r) =>
      kind === "people"
        ? { k: key(), name: r.name, role: (r as Person).role, qual: (r as Person).qual ?? "", focus: (r as Person).focus ?? "", bio: (r as Person).bio, img: (r as Person).photo ?? null }
        : { k: key(), name: r.name, url: (r as Logo).url, img: (r as Logo).image ?? null },
    ),
  );
  const move = (i: number, d: number) =>
    setRows((x) => {
      const n = [...x];
      const j = i + d;
      if (j < 0 || j >= n.length) return n;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <div className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <div key={r.k} className="grid gap-3 rounded-xl border border-[#e8eeea] p-3 md:grid-cols-[150px_1fr]">
          <input type="hidden" name="row_key" value={r.k} />
          <ImageField name={`row_${r.k}_img`} folder="pages" multiple={false} existing={r.img ? [r.img] : []} help={kind === "logos" ? "Logo" : "Photo"} />
          <div className="flex flex-col gap-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div><label className="a-label">{kind === "people" ? "Name" : kind === "photos" ? "Label on the photo" : "Organisation"}</label><input name="row_name" defaultValue={r.name} placeholder={kind === "photos" ? "e.g. Production floor" : ""} className="a-input" /></div>
              {kind === "photos" ? null : kind === "people" ? (
                <div><label className="a-label">Role</label><input name="row_role" defaultValue={r.role} placeholder="e.g. Director · Finance" className="a-input" /></div>
              ) : (
                <div><label className="a-label">Website (optional)</label><input name="row_url" defaultValue={r.url} placeholder="https://…" className="a-input" /></div>
              )}
            </div>
            {kind === "people" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <div><label className="a-label">Qualifications (optional)</label><input name="row_qual" defaultValue={r.qual} placeholder="e.g. BAMS" className="a-input" /></div>
                <div><label className="a-label">Looks after (optional)</label><input name="row_focus" defaultValue={r.focus} placeholder="e.g. Finance and purchase" className="a-input" /></div>
              </div>
            )}
            {kind === "people" && (
              <div><label className="a-label">Short bio (optional)</label><textarea name="row_bio" rows={3} defaultValue={r.bio} className="a-textarea" /></div>
            )}
            <div className="flex gap-2 text-sm">
              <button type="button" className="a-btn-ghost h-8" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button type="button" className="a-btn-ghost h-8" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <button type="button" className="font-semibold text-[#a3361f]" onClick={() => setRows((x) => x.filter((y) => y.k !== r.k))}>Remove</button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="a-btn-ghost self-start" onClick={() => setRows((x) => [...x, { k: key(), name: "", role: "", qual: "", focus: "", bio: "", url: "", img: null }])}>
        + Add {kind === "people" ? "person" : kind === "photos" ? "photo" : "logo"}
      </button>
    </div>
  );
}

function IntroFields({ d }: { d: IntroData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-3">
        <div><label className="a-label">Small line above the title</label><input name="eyebrow" defaultValue={d.eyebrow ?? ""} placeholder="e.g. Our story" className="a-input" /></div>
        <div>
          <label className="a-label">Introduction</label>
          <textarea name="body" rows={7} defaultValue={d.body ?? ""} className="a-textarea" />
          <p className="a-help">{MD_HELP}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="a-label">Name under the text (optional)</label><input name="name" defaultValue={d.name ?? ""} placeholder="e.g. founder’s name" className="a-input" /></div>
          <div><label className="a-label">Their role</label><input name="role" defaultValue={d.role ?? ""} placeholder="e.g. Founder" className="a-input" /></div>
        </div>
      </div>
      <div><p className="a-label">Wide photo</p><ImageField name="image" folder="pages" maxSide={2200} multiple={false} existing={d.image ? [d.image] : []} help="A wide photo — the factory, clinic, herbs or founder. Landscape works best." /></div>
    </div>
  );
}

type Col = { key: string; label: string; w?: string; ph?: string; long?: boolean };

/** Generic repeatable rows; each column is submitted as `row_<key>` in order. */
function SimpleRows({ cols, initial, noun, help }: { cols: Col[]; initial: Record<string, string>[]; noun: string; help?: string }) {
  const [rows, setRows] = useState<Record<string, string>[]>(() => initial.map((r) => ({ ...r, _k: key() })));
  const short = cols.filter((c) => !c.long);
  const long = cols.filter((c) => c.long);
  const move = (i: number, d: number) =>
    setRows((x) => {
      const n = [...x];
      const j = i + d;
      if (j < 0 || j >= n.length) return n;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  return (
    <div className="flex flex-col gap-3">
      {help && <p className="a-help">{help}</p>}
      {rows.map((r, i) => (
        <div key={r._k} className="flex flex-col gap-2 rounded-xl border border-[#e8eeea] p-3">
          <div className="grid gap-2" style={{ gridTemplateColumns: short.map((c) => c.w ?? "1fr").join(" ") }}>
            {short.map((c) => (
              <div key={c.key}>
                <label className="a-label">{c.label}</label>
                <input name={`row_${c.key}`} defaultValue={r[c.key] ?? ""} placeholder={c.ph} className="a-input" />
              </div>
            ))}
          </div>
          {long.map((c) => (
            <div key={c.key}>
              <label className="a-label">{c.label}</label>
              <textarea name={`row_${c.key}`} rows={2} defaultValue={r[c.key] ?? ""} placeholder={c.ph} className="a-textarea" />
            </div>
          ))}
          <div className="flex gap-2 text-sm">
            <button type="button" className="a-btn-ghost h-8" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button type="button" className="a-btn-ghost h-8" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button type="button" className="font-semibold text-[#a3361f]" onClick={() => setRows((x) => x.filter((y) => y._k !== r._k))}>Remove</button>
          </div>
        </div>
      ))}
      <button type="button" className="a-btn-ghost self-start" onClick={() => setRows((x) => [...x, { _k: key() }])}>+ Add {noun}</button>
    </div>
  );
}

function FounderFields({ d }: { d: FounderData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
      <div className="flex flex-col gap-3">
        <div><p className="a-label">Portrait</p><ImageField name="image" folder="pages" multiple={false} existing={d.image ? [d.image] : []} help="A portrait photo. It sits inside NUPAL’s DNA illustration." /></div>
        <div><label className="a-label">Badge</label><input name="badge" defaultValue={d.badge ?? ""} placeholder="e.g. Vaidyavachaspathy" className="a-input" /></div>
        <div><label className="a-label">Badge small line</label><input name="badgeSub" defaultValue={d.badgeSub ?? ""} placeholder="e.g. Ayurveda’s highest title" className="a-input" /></div>
      </div>
      <div className="flex flex-col gap-3">
        <div><label className="a-label">Small line above the title</label><input name="eyebrow" defaultValue={d.eyebrow ?? ""} placeholder="e.g. The founder" className="a-input" /></div>
        <div><label className="a-label">Quote (optional)</label><textarea name="quote" rows={2} defaultValue={d.quote ?? ""} className="a-textarea" /></div>
        <div><label className="a-label">Story</label><textarea name="body" rows={7} defaultValue={d.body ?? ""} className="a-textarea" /><p className="a-help">{MD_HELP}</p></div>
      </div>
    </div>
  );
}

/** Quality & Research → Inside Our Kochi Unit: the video, its caption, and the photo tiles beside it. */
function UnitFields({ d }: { d: UnitData }) {
  return (
    <div className="flex flex-col gap-5">
      <div><label className="a-label">Text under the heading</label><input name="text" defaultValue={d.text ?? ""} placeholder="Our own unit in Kadavanthra, Kochi, where every batch begins." className="a-input" /></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="a-label">Video</p>
          <VideoField name="video" initial={d.video ?? ""} />
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <p className="a-label">Cover picture (optional)</p>
            <ImageField name="poster" folder="pages" multiple={false} maxSide={1600} existing={d.poster ? [d.poster] : []} help="Shown before the video plays. Without one, an uploaded video shows its first frame and a YouTube video its own thumbnail." />
          </div>
          <div><label className="a-label">Video title</label><input name="videoTitle" defaultValue={d.videoTitle ?? ""} placeholder="Watch: a walk through our unit" className="a-input" /></div>
          <div><label className="a-label">Video caption</label><input name="videoText" defaultValue={d.videoText ?? ""} placeholder="A short tour from raw material store to dispatch." className="a-input" /></div>
        </div>
      </div>
      <div>
        <p className="a-label">Photos beside the video</p>
        <p className="a-help mb-2">The first four are shown beside the video; any more appear under “View all photos”.</p>
        <Rows kind="photos" initial={(d.photos ?? []).map((p) => ({ name: p.label, url: "", image: p.image }))} />
      </div>
    </div>
  );
}
