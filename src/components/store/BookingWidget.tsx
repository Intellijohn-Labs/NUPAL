"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createBooking, type BookingResult } from "@/app/(store)/consult/actions";
import { inr, minToLabel } from "@/lib/format";
import { dateLabel } from "@/lib/time";
import { CONCERN_EVENT, CONSULT_CONCERNS, consultConcernLabel } from "@/lib/consult";
import { DoctorPhoto } from "./DoctorPhoto";

/** Sends the browser to PayU's payment page with the signed fields from the server. */
function goToPayu(p: { action: string; fields: Record<string, string> }) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = p.action;
  for (const [k, v] of Object.entries(p.fields)) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  }
  document.body.appendChild(f);
  f.submit();
}

type Doctor = { id: string; name: string; photo?: string | null; qualifications?: string };
type CType = { id: string; key: string; name: string; description: string; durationMin: number; fee: number | null };

const ICONS: Record<string, string> = {
  video: "M3 6h13v12H3zM16 10l5-3v10l-5-3z",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  clinic: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6",
};
const CONCERNS: string[] = [...CONSULT_CONCERNS.map((c) => c.label), "Other"];
const STEPS = ["Doctor", "Date and time", "Details and payment", "Meet link"];

export function BookingWidget({ doctors, types, initialConcern = "" }: { doctors: Doctor[]; types: CType[]; initialConcern?: string }) {
  const [concern, setConcern] = useState(initialConcern ? consultConcernLabel(initialConcern) : "");
  // a concern from the address (e.g. Liver Health from its concern page) that isn't in the short list gets its own chip
  const [concernOptions, setConcernOptions] = useState(() => (concern && !CONCERNS.includes(concern) ? [concern, ...CONCERNS] : CONCERNS));
  const [step, setStep] = useState(1);
  const [doctorId, setDoctorId] = useState<string>("any");
  const [typeId, setTypeId] = useState<string>(types.length === 1 ? types[0].id : "");

  // the "Tell us your concern" chips further down the page set the concern here
  useEffect(() => {
    const on = (e: Event) => {
      const c = String((e as CustomEvent<string>).detail ?? "");
      if (!c) return;
      setConcern(c);
      setConcernOptions((o) => (o.includes(c) ? o : [c, ...o]));
    };
    window.addEventListener(CONCERN_EVENT, on);
    return () => window.removeEventListener(CONCERN_EVENT, on);
  }, []);
  const [dates, setDates] = useState<{ date: string; open: boolean }[]>([]);
  const [date, setDate] = useState<string>("");
  const [slots, setSlots] = useState<number[] | null>(null);
  const [min, setMin] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Extract<BookingResult, { ok: true }> | null>(null);
  const [pending, start] = useTransition();
  const [paying, setPaying] = useState(false);
  const type = types.find((t) => t.id === typeId);

  useEffect(() => {
    if (step !== 2) return;
    fetch(`/api/consult/dates?doctor=${doctorId}`)
      .then((r) => r.json())
      .then((d: { date: string; open: boolean }[]) => {
        setDates(d);
        if (!date) setDate(d.find((x) => x.open)?.date ?? "");
      });
  }, [step, doctorId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (step !== 2 || !date || !typeId) return;
    setSlots(null);
    setMin(null);
    fetch(`/api/consult/slots?date=${date}&type=${typeId}&doctor=${doctorId}`)
      .then((r) => r.json())
      .then(setSlots)
      .catch(() => setSlots([]));
  }, [step, date, typeId, doctorId]);

  function submit(form: FormData) {
    setError("");
    const get = (k: string) => String(form.get(k) ?? "");
    start(async () => {
      const res = await createBooking({
        typeId,
        doctorId,
        date,
        min: min ?? -1,
        name: get("name"),
        phone: get("phone").replace(/\D/g, "").slice(-10),
        age: get("age").trim() ? Number(get("age")) : null,
        concern,
        email: get("email"),
        notes: get("notes"),
      });
      if (!res.ok) return setError(res.error);
      if (res.payu) {
        setPaying(true);
        return goToPayu(res.payu); // the booking is confirmed when PayU sends the patient back
      }
      setDone(res);
      setStep(4);
    });
  }

  const titles = ["", "Choose your doctor", "Pick a date and time", "Your details", "You’re booked"];
  const single = types.length === 1 ? types[0] : null;
  const morning = (slots ?? []).filter((m) => m < 14 * 60);
  const evening = (slots ?? []).filter((m) => m >= 14 * 60);
  const feeText = (fee: number | null) => (fee == null ? "Fee confirmed on booking" : fee === 0 ? "Free" : inr(fee));

  return (
    <section aria-label="Book a consultation" className="overflow-hidden rounded-3xl bg-white shadow-[0_30px_60px_-36px_rgba(35,64,46,.55)]">
      {single && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-[#174D36] px-5 py-3 text-[13.5px] text-[#d6e2d6] sm:px-7">
          <span className="font-semibold text-white">{single.name}</span>
          <span aria-hidden="true" className="text-white/30">|</span>
          <span>{single.durationMin} minutes</span>
          {single.key === "video" && (
            <>
              <span aria-hidden="true" className="text-white/30">|</span>
              <span>Google Meet link by email</span>
            </>
          )}
          <span className="ml-auto font-display text-lg text-[#E7C88F]">{feeText(single.fee)}</span>
        </p>
      )}
      <div className="flex flex-col gap-4 border-b border-line px-5 pb-5 pt-5 sm:px-7">
        <ol aria-label="Booking steps" className="flex items-center">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const state = n < step || step === 4 ? "done" : n === step ? "now" : "next";
            return (
              <li key={label} className="flex flex-1 items-center last:flex-none" aria-current={state === "now" ? "step" : undefined}>
                <span
                  title={label}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    state === "next" ? "border-[1.5px] border-line text-muted" : state === "now" ? "bg-[#174D36] text-white" : "bg-[#84B641] text-white"
                  }`}
                >
                  {state === "done" ? "✓" : n}
                  <span className="sr-only"> {label}</span>
                </span>
                {n < STEPS.length && <span aria-hidden="true" className={`mx-2 h-[2px] flex-1 rounded ${n < step || step === 4 ? "bg-[#84B641]" : "bg-line"}`} />}
              </li>
            );
          })}
        </ol>
        <h2 className="text-xl text-[#174D36] sm:text-2xl">{titles[step]}</h2>
      </div>

      <div className="p-5 sm:p-7">
        {step === 1 && (
          <div className="fade-in flex flex-col gap-6">
            <div role="radiogroup" aria-label="Doctor" className="grid gap-3 sm:grid-cols-3">
              {[{ id: "any", name: "First available", photo: null, qualifications: "" } as Doctor, ...doctors].map((d) => {
                const on = doctorId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setDoctorId(d.id)}
                    className={`relative flex items-center gap-3 rounded-2xl border-[1.5px] p-3 text-left transition-colors sm:flex-col sm:p-4 sm:text-center ${
                      on ? "border-[#174D36] bg-[#EEF5EC]" : "border-line hover:border-sage"
                    }`}
                  >
                    {d.id === "any" ? (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#E8F0E4]">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2A6A4B" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                      </span>
                    ) : (
                      <DoctorPhoto src={d.photo ?? null} name={d.name} size={64} />
                    )}
                    <span>
                      <span className="block font-semibold text-[#1D2A22]">{d.name}</span>
                      <span className="text-[13px] text-muted">{d.id === "any" ? "We pick the next open time" : d.qualifications || "BAMS"}</span>
                    </span>
                    {on && (
                      <span aria-hidden="true" className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#174D36] text-[11px] text-white">✓</span>
                    )}
                  </button>
                );
              })}
            </div>

            {!single && (
              <div role="radiogroup" aria-label="Type of consultation" className="flex flex-col gap-2">
                {types.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={typeId === t.id}
                    onClick={() => setTypeId(t.id)}
                    className={`flex items-center gap-4 rounded-2xl border-[1.5px] p-4 text-left transition-colors ${typeId === t.id ? "border-[#174D36] bg-[#EEF5EC]" : "border-line hover:border-sage"}`}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-mist">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3E5A42" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                        <path d={ICONS[t.key] ?? ICONS.video} />
                      </svg>
                    </span>
                    <span className="flex-1">
                      <span className="block text-[17px] font-medium">{t.name}</span>
                      <span className="text-sm text-muted">{t.durationMin} min{t.description ? ` · ${t.description}` : ""}</span>
                    </span>
                    <span className="text-right text-sm font-medium text-sage-dark">{feeText(t.fee)}</span>
                  </button>
                ))}
              </div>
            )}

            <fieldset>
              <legend className="font-medium text-[#1D2A22]">
                What is your concern? <span className="text-sm font-normal text-muted">(optional, helps the doctor prepare)</span>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {concernOptions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={concern === c}
                    onClick={() => setConcern(concern === c ? "" : c)}
                    className={`min-h-[40px] rounded-full border px-4 text-[13.5px] font-medium transition-colors ${
                      concern === c ? "border-[#174D36] bg-[#174D36] text-white" : "border-[#d9d4c4] bg-white text-[#174D36] hover:border-[#397C42]"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </fieldset>

            <button type="button" className="btn-primary w-full sm:w-auto sm:self-start sm:px-10" disabled={!typeId} onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in flex flex-col gap-5">
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Date">
              {dates.map((d, i) => {
                const [, , dd] = d.date.split("-");
                const label = dateLabel(d.date);
                return (
                  <button
                    key={d.date}
                    type="button"
                    role="radio"
                    aria-checked={date === d.date}
                    aria-label={`${label}${d.open ? "" : ", no slots"}`}
                    disabled={!d.open}
                    onClick={() => setDate(d.date)}
                    className={`flex w-16 shrink-0 flex-col items-center rounded-2xl border-[1.5px] py-2 ${
                      date === d.date ? "border-sage bg-sage text-white" : d.open ? "border-line" : "border-transparent bg-[#f4f2ee] text-[#8a8f8b]"
                    }`}
                  >
                    <span className="text-xs">{i === 0 ? "Today" : label.slice(0, 3)}</span>
                    <span className="text-xl font-semibold">{Number(dd)}</span>
                    <span className="text-[10px]">{d.open ? label.split(" ")[2] : "Closed"}</span>
                  </button>
                );
              })}
            </div>
            {slots === null ? (
              <p className="text-muted">Loading open times…</p>
            ) : slots.length === 0 ? (
              <p className="rounded-xl bg-cream px-4 py-3 text-muted">No open times on this day. Please pick another date.</p>
            ) : (
              [
                ["Morning", morning],
                ["Afternoon & evening", evening],
              ].map(([label, list]) =>
                (list as number[]).length ? (
                  <div key={label as string}>
                    <p className="mb-2 text-sm font-medium text-muted">{label as string}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={label as string}>
                      {(list as number[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={min === m}
                          onClick={() => setMin(m)}
                          className={`h-11 rounded-xl border-[1.5px] text-sm font-medium ${min === m ? "border-sage bg-sage text-white" : "border-line hover:border-sage"}`}
                        >
                          {minToLabel(m)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null,
              )
            )}
            <div className="flex gap-3 pt-2">
              <button type="button" className="btn-outline" onClick={() => setStep(1)}>Back</button>
              <button type="button" className="btn-primary flex-1" disabled={min == null} onClick={() => setStep(3)}>
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form action={submit} className="fade-in grid grid-cols-2 gap-4">
            <p className="col-span-2 rounded-xl bg-mist px-4 py-3 text-sm">
              {type?.name} · {dateLabel(date)} · {min != null ? minToLabel(min) : ""} ·{" "}
              {doctorId === "any" ? "First available doctor" : doctors.find((d) => d.id === doctorId)?.name}
              {concern ? ` · ${concern}` : ""}
            </p>
            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="b-name" className="label">Full name</label>
              <input id="b-name" name="name" required autoComplete="name" className="field" />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="b-phone" className="label">WhatsApp number</label>
              <div className="flex h-12 overflow-hidden rounded-xl border border-[#cfc5b0] focus-within:border-sage">
                <span className="flex items-center border-r border-[#cfc5b0] bg-cream px-3 text-muted">+91</span>
                <input id="b-phone" name="phone" required inputMode="numeric" autoComplete="tel-national" className="min-w-0 flex-1 px-3 outline-none" />
              </div>
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="b-email" className="label">Email{type?.key === "video" ? "" : <span className="font-normal text-muted"> (optional)</span>}</label>
              <input id="b-email" name="email" type="email" autoComplete="email" required={type?.key === "video"} className="field" />
              {type?.key === "video" && <p className="text-[13px] text-muted">We email your Google Meet video call link here.</p>}
            </div>
            <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
              <label htmlFor="b-age" className="label">Age <span className="font-normal text-muted">(optional)</span></label>
              <input id="b-age" name="age" inputMode="numeric" maxLength={3} className="field" />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="b-notes" className="label">Anything the doctor should know? <span className="font-normal text-muted">(optional)</span></label>
              <textarea id="b-notes" name="notes" rows={2} className="field h-auto py-3" />
            </div>
            {error && <p role="alert" className="col-span-2 rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">{error}</p>}
            {type?.fee ? (
              <p className="col-span-2 rounded-lg bg-cream px-3 py-2 text-sm">
                Consultation fee <b>{inr(type.fee)}</b>, paid securely through PayU (UPI, cards, net banking). Your Google Meet link is emailed as soon as the payment is confirmed.
              </p>
            ) : null}
            <p className="col-span-2 text-sm text-muted">Your details are shared only with our doctors and authorised staff.</p>
            <div className="col-span-2 flex gap-3">
              <button type="button" className="btn-outline" onClick={() => setStep(2)}>Back</button>
              <button type="submit" className="btn-primary flex-1" disabled={pending || paying}>
                {paying ? "Opening secure payment…" : pending ? "Booking…" : type?.fee ? `Pay ${inr(type.fee)} and book` : "Confirm booking"}
              </button>
            </div>
          </form>
        )}

        {step === 4 && done && (
          <div role="status" className="fade-in flex flex-col items-center gap-4 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sage">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            <p className="font-display text-2xl">Booking #{done.number}</p>
            <div className="w-full rounded-2xl bg-cream p-4 text-left text-[15px] leading-7">
              <p>{done.type} with {done.doctor}</p>
              <p>{done.when}</p>
              {done.status === "PENDING_PAYMENT" ? (
                <p className="mt-2 text-sage-dark">
                  Consultation fee {done.fee ? inr(done.fee) : ""}. Our team will send you a payment link on WhatsApp to confirm your slot.
                </p>
              ) : (
                <p className="mt-2 text-sage-dark">
                  {done.meetLink
                    ? `Your Google Meet link is below${done.email ? ` and in your email (${done.email})` : ""}.`
                    : done.email
                      ? `We’ve emailed the details to ${done.email}.`
                      : "Our team will contact you on WhatsApp before your slot."}
                </p>
              )}
              {done.meetLink && (
                <a href={done.meetLink} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3 inline-flex">Join Google Meet</a>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/shop" className="btn-primary">Continue shopping</Link>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  setStep(1);
                  setDone(null);
                  setMin(null);
                }}
              >
                Book another
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
