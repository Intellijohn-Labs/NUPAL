import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { PayServiceForm } from "./PayServiceForm";

export const metadata: Metadata = {
  title: "Pay for services",
  description: "Ordered a product or service from Nupal Ayurveda by phone or email? Pay for it securely online here.",
};

type SP = Promise<{ payment?: string }>;

export default async function PayForServicesPage({ searchParams }: { searchParams: SP }) {
  const [{ payment }, s] = await Promise.all([searchParams, getSettings()]);
  // "0484 2317881, 2315791" → the second number gets the first one's area code
  const parts = s.phone
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const std = parts[0]?.match(/^(0\d{2,4})\s/)?.[1];
  const phones = parts.map((p) => (std && /^\d{6,8}$/.test(p) ? `${std} ${p}` : p));

  return (
    <div className="container-x grid max-w-[1040px] gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_1.35fr] lg:gap-12">
      <div className="flex flex-col gap-5">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-gold">Secure online payment</p>
        <h1 className="text-4xl sm:text-5xl">Pay for services</h1>
        <p className="text-lg leading-relaxed text-muted">
          If you have ordered a product or service from us by phone or email, you can pay for it here. Enter the amount and what it is for, and you&apos;ll be taken to PayU to pay securely.
        </p>
        {(phones.length > 0 || s.email) && (
          <div className="rounded-2xl border border-line bg-white/60 p-5 text-[15px] leading-relaxed">
            <p className="font-semibold text-ink">Not sure of the amount?</p>
            <p className="mt-1 text-muted">Call us before paying and we&apos;ll confirm it.</p>
            <ul className="mt-3 flex flex-col gap-1.5">
              {phones.map((p) => (
                <li key={p}>
                  <a href={`tel:${p.replace(/[^\d+]/g, "")}`} className="font-medium text-forest hover:underline">{p}</a>
                </li>
              ))}
              {s.email && (
                <li>
                  <a href={`mailto:${s.email}`} className="font-medium text-forest hover:underline">{s.email}</a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <PayServiceForm failed={payment === "error"} />
    </div>
  );
}
