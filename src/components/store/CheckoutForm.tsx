"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { INDIAN_STATES } from "@/lib/india";
import { inr } from "@/lib/format";
import { placeOrder, type PayuRedirect } from "@/app/(store)/checkout/actions";
import { useCart } from "./CartProvider";

type Props = { shippingFee: number; freeShippingAbove: number | null; codEnabled: boolean; codCharge: number; onlineEnabled: boolean; notice?: string; customer?: { name: string; email: string } | null; signInAvailable?: boolean };

/** Sends the browser to PayU’s payment page with the signed fields from the server. */
function goToPayu(p: PayuRedirect) {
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

/** India flag, drawn inline (emoji flags show as letters on Windows). */
function IndiaFlag() {
  return (
    <svg width="22" height="15" viewBox="0 0 30 20" aria-hidden="true" className="shrink-0 rounded-[2px] ring-1 ring-black/10">
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth=".6" />
      <circle cx="15" cy="10" r=".5" fill="#000080" />
    </svg>
  );
}

type PinInfo = { district: string; state: string; places: string[] };

export function CheckoutForm({ shippingFee, freeShippingAbove, codEnabled, codCharge, onlineEnabled, notice, customer, signInAvailable }: Props) {
  const { items, subtotal, clear, ready } = useCart();
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [pay, setPay] = useState<"online" | "cod">(onlineEnabled ? "online" : "cod");
  const [redirecting, setRedirecting] = useState(false);
  const shipping = freeShippingAbove != null && subtotal >= freeShippingAbove ? 0 : shippingFee;
  const cod = pay === "cod" ? codCharge : 0;
  const total = subtotal + shipping + cod;
  const canOrder = pay === "online" ? onlineEnabled : codEnabled;
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("Kerala");
  const [pinInfo, setPinInfo] = useState<PinInfo | null>(null);
  const [pinMsg, setPinMsg] = useState("");
  const [city, setCity] = useState("");
  const [typeCity, setTypeCity] = useState(false); // "Other" chosen, or no list for this pincode
  const lastPin = useRef("");

  /** Fills district and state from India Post once a 6-digit pincode is typed. */
  async function lookupPin(pin: string) {
    if (!/^[1-9]\d{5}$/.test(pin) || pin === lastPin.current) return;
    lastPin.current = pin;
    setPinMsg("Finding your area…");
    try {
      const j = (await (await fetch(`/api/pincode/${pin}`)).json()) as { ok: boolean } & Partial<PinInfo>;
      if (lastPin.current !== pin) return;
      if (j.ok && j.district && j.state) {
        const places = j.places ?? [];
        setPinInfo({ district: j.district, state: j.state, places });
        // pick the area for them when the pincode has just one, otherwise let them choose
        setCity(places.length === 1 ? places[0] : places.includes(city) ? city : "");
        setTypeCity(places.length === 0);
        setDistrict(j.district);
        setState(j.state);
        setPinMsg(`${j.district}, ${j.state}`);
      } else {
        setPinInfo(null);
        setTypeCity(true);
        setPinMsg("We couldn’t find this pincode. Please check it, or fill in the district and state.");
      }
    } catch {
      setPinMsg("");
    }
  }

  if (ready && !items.length)
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-3xl">Your cart is empty</h1>
        <Link href="/shop" className="btn-primary mt-6">Browse products</Link>
      </div>
    );

  function submit(form: FormData) {
    setError("");
    const get = (k: string) => String(form.get(k) ?? "");
    start(async () => {
      const res = await placeOrder({
        customerName: get("customerName"),
        phone: get("phone").replace(/\D/g, "").slice(-10),
        email: get("email"),
        address: get("address"),
        city: get("city"),
        district: get("district"),
        state: get("state"),
        pincode: get("pincode"),
        notes: get("notes"),
        pay,
        items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
      });
      if (!res.ok) return setError(res.error);
      if (res.payu) {
        // Keep the cart until PayU confirms the payment (cleared on the order page after success).
        setRedirecting(true);
        return goToPayu(res.payu);
      }
      clear();
      router.push(`/order/${res.orderId}`);
    });
  }

  return (
    <div className="container-x py-10 sm:py-14">
      <h1 className="mb-3 text-[clamp(30px,3.6vw,44px)]">Checkout</h1>
      <p className="mb-8 text-[15px] text-muted">
        {customer ? (
          <>Signed in as <span className="font-medium text-ink">{customer.email}</span>. This order will be saved to your account.</>
        ) : signInAvailable ? (
          <>
            Checking out as a guest.{" "}
            {/* plain link: a full-page redirect to Google, not an in-app page */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/auth/google?next=/checkout" className="font-medium text-forest underline">Sign in with Google</a> to keep this order in your account (optional).
          </>
        ) : (
          "Checking out as a guest."
        )}
      </p>
      <form action={submit} className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <fieldset className="grid gap-4 rounded-2xl border border-line p-5 sm:grid-cols-2">
            <legend className="px-1 font-display text-xl">Delivery details</legend>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="customerName" className="label">Full name</label>
              <input id="customerName" name="customerName" autoComplete="name" defaultValue={customer?.name || undefined} required className="field" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="phone" className="label">Mobile number (WhatsApp)</label>
              <div className="field flex items-center gap-2 px-0 focus-within:border-sage">
                <span className="flex h-full items-center gap-1.5 border-r border-line pl-3 pr-2.5 text-[15px] text-ink" aria-label="India, plus 91">
                  <IndiaFlag />+91
                </span>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={16}
                  required
                  placeholder="98765 43210"
                  className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" defaultValue={customer?.email || undefined} required={pay === "online"} className="field" />
              <p className="text-[13px] text-muted">{pay === "online" ? "Needed for online payment: PayU sends your receipt here." : "For order updates. You can leave it empty for cash on delivery."}</p>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="address" className="label">House name, street and area</label>
              <input id="address" name="address" autoComplete="street-address" required className="field" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pincode" className="label">Pincode</label>
              <input
                id="pincode"
                name="pincode"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                pattern="[0-9]{6}"
                title="6-digit pincode"
                required
                className="field"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "");
                  if (v.length === 6) lookupPin(v);
                  else if (pinMsg) setPinMsg("");
                }}
              />
              {pinMsg && <p aria-live="polite" className="text-[13px] text-muted">{pinMsg}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="city" className="label">City / town</label>
              {pinInfo?.places.length && !typeCity ? (
                <select
                  id="city"
                  name="city"
                  value={city}
                  onChange={(e) => {
                    if (e.target.value === "__other") {
                      setTypeCity(true);
                      setCity("");
                    } else setCity(e.target.value);
                  }}
                  required
                  className="field"
                >
                  <option value="" disabled>Choose your area</option>
                  {pinInfo.places.map((p) => <option key={p} value={p}>{p}</option>)}
                  <option value="__other">Other (type it)</option>
                </select>
              ) : (
                <input id="city" name="city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} required className="field" />
              )}
              {typeCity && pinInfo?.places.length ? (
                <button type="button" onClick={() => { setTypeCity(false); setCity(pinInfo.places.length === 1 ? pinInfo.places[0] : ""); }} className="self-start text-[13px] text-forest underline">
                  Choose from the list
                </button>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="district" className="label">District</label>
              <input id="district" name="district" value={district} onChange={(e) => setDistrict(e.target.value)} required className="field" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="state" className="label">State</label>
              <select id="state" name="state" autoComplete="address-level1" value={state} onChange={(e) => setState(e.target.value)} required className="field">
                {!(INDIAN_STATES as readonly string[]).includes(state) && <option value={state}>{state}</option>}
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="notes" className="label">Note for delivery (optional)</label>
              <textarea id="notes" name="notes" rows={2} className="field h-auto py-3" />
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3 rounded-2xl border border-line p-5">
            <legend className="px-1 font-display text-xl">Payment</legend>
            {onlineEnabled && (
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${pay === "online" ? "border-sage bg-mist" : "border-line"}`}>
                <input type="radio" name="pay" value="online" checked={pay === "online"} onChange={() => setPay("online")} className="mt-1 accent-[#567459]" />
                <span>
                  <span className="block font-medium">Pay online</span>
                  <span className="text-sm text-muted">UPI, cards, net banking or wallets, through PayU’s secure page.</span>
                </span>
              </label>
            )}
            {codEnabled && (
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${pay === "cod" ? "border-sage bg-mist" : "border-line"}`}>
                <input type="radio" name="pay" value="cod" checked={pay === "cod"} onChange={() => setPay("cod")} className="mt-1 accent-[#567459]" />
                <span>
                  <span className="block font-medium">Cash on delivery</span>
                  <span className="text-sm text-muted">Pay when your order arrives{codCharge ? ` (₹${codCharge} COD charge)` : ""}.</span>
                </span>
              </label>
            )}
          </fieldset>
        </div>
        <aside className="flex flex-col gap-3 rounded-2xl bg-cream p-6">
          <h2 className="text-xl">Your order</h2>
          <ul className="flex flex-col gap-2 text-[15px]">
            {items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-3">
                <span>{i.name} <span className="text-muted">· {i.label} × {i.qty}</span></span>
                <span>{inr(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="my-1 h-px bg-line" />
          <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{inr(subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-muted">Delivery</span><span>{shipping === 0 ? "Free" : inr(shipping)}</span></div>
          {cod > 0 && <div className="flex justify-between"><span className="text-muted">COD charge</span><span>{inr(cod)}</span></div>}
          <div className="flex items-baseline justify-between"><span className="text-lg font-medium">Total</span><span className="text-2xl font-semibold">{inr(total)}</span></div>
          {notice && !error && <p role="status" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">{notice}</p>}
          {error && <p role="alert" className="rounded-lg bg-[#fbe6e0] px-3 py-2 text-sm text-[#a3361f]">{error}</p>}
          <button type="submit" disabled={pending || redirecting || !canOrder} className="btn-primary mt-2 h-14 text-base">
            {redirecting ? "Opening secure payment…" : pending ? "Placing order…" : pay === "online" ? `Pay ${inr(total)}` : `Place order · ${inr(total)}`}
          </button>
          {!codEnabled && !onlineEnabled && <p className="text-sm text-[#a3361f]">Ordering is paused right now. Please contact us on WhatsApp.</p>}
        </aside>
      </form>
    </div>
  );
}
