import type { Metadata } from "next";
import { TrackForm } from "./TrackForm";

export const metadata: Metadata = { title: "Track your order", description: "Check where your Nupal Ayurveda order is with your order number and phone number." };

export default function TrackPage() {
  return (
    <div className="container-x flex max-w-[720px] flex-col gap-6 py-12 sm:py-16">
      <div>
        <h1 className="text-4xl">Track your order</h1>
        <p className="mt-2 text-lg text-muted">Enter the order number from your confirmation and the phone number you used at checkout.</p>
      </div>
      <TrackForm />
    </div>
  );
}
