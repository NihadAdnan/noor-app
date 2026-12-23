"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { FreeDeliveryBar, rememberOrder, useCart, useHydrated } from "@/components/cart";
import { Icon } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { taka } from "@/lib/format";
import { placeOrder, quote, sendCode } from "./actions";

type Zone = { label: string; eta: string; fee: number };
type Props = {
  districts: Record<string, string[]>;
  zones: { inside: Zone; outside: Zone };
  payments: { id: string; name: string; note: string }[];
  freeThreshold: number;
  paymentSandbox: boolean;
  smsSandbox: boolean;
  customer: { name: string; phone: string; email: string; district: string; area: string; address: string } | null;
};
type Quote = Awaited<ReturnType<typeof quote>>;
type Method = "cod" | "bkash" | "nagad" | "card";

const field = "h-12 w-full rounded-xl border border-line-strong bg-white px-3 text-ink outline-none focus:border-brand";
const labelCls = "mb-1.5 block text-[13px] font-bold";

const tagColor: Record<string, string> = { cod: "#5B655F", bkash: "#C2185B", nagad: "#C24E0E", card: "#1F2F5A" };

export function CheckoutForm({ districts, zones, payments, paymentSandbox, smsSandbox, customer }: Props) {
  const router = useRouter();
  const { lines, clear } = useCart();
  const hydrated = useHydrated();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState<{ devCode?: string } | null>(null);
  const [name, setName] = useState(customer?.name ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [district, setDistrict] = useState(customer?.district && customer.district in districts ? customer.district : "Dhaka");
  const [area, setArea] = useState(customer?.area ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [saveAddress, setSaveAddress] = useState(true);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<Method>("cod");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [q, setQ] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const [placing, startPlacing] = useTransition();

  const cartLines = useMemo(
    () => lines.map((l) => ({ productId: l.productId, size: l.size, color: l.color, qty: l.qty })),
    [lines],
  );

  useEffect(() => {
    if (!cartLines.length) return;
    let live = true;
    quote({ lines: cartLines, district, coupon }).then((r) => live && setQ(r));
    return () => {
      live = false;
    };
  }, [cartLines, district, coupon]);

  if (!hydrated) return <div className="px-6 py-16 text-center text-muted">Loading your cart…</div>;
  if (!lines.length) {
    return (
      <div className="px-6 py-16 text-center">
        <h1 className="text-xl font-extrabold">Your cart is empty</h1>
        <p className="mt-1 text-sm text-muted">Add something to your cart to check out.</p>
        <Link href="/" className="mt-5 inline-flex h-12 items-center rounded-xl bg-brand px-6 font-bold text-white">
          Continue shopping
        </Link>
      </div>
    );
  }

  const zone = district === "Dhaka" ? zones.inside : zones.outside;
  const ready = q?.ok ? q : null;
  const total = ready?.total ?? 0;
  const ctaVerb = method === "cod" ? "Place order" : `Pay with ${payments.find((p) => p.id === method)?.name.split(" ")[0]}`;

  function onSendCode() {
    setCodeError(null);
    startSending(async () => {
      const r = await sendCode(phone);
      if (r.ok) setCodeSent({ devCode: r.devCode });
      else setCodeError(r.error);
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCodeError(null);
    if (!customer && !codeSent) {
      setCodeError("Tap “Send code” to verify your number first.");
      document.getElementById("phone")?.focus();
      return;
    }
    startPlacing(async () => {
      const r = await placeOrder({
        phone,
        code,
        name,
        email,
        district,
        area,
        address,
        note,
        paymentMethod: method,
        coupon,
        saveAddress: customer ? saveAddress : undefined,
        lines: cartLines,
      });
      if (!r.ok) {
        if ("field" in r && r.field === "code") {
          setCodeError(r.error);
          document.getElementById("code")?.focus();
        } else setError(r.error);
        return;
      }
      rememberOrder(r.token);
      clear();
      router.push(r.redirectTo);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-xl pb-32">
      <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
        <h1 className="text-lg font-extrabold">Checkout</h1>
        <span className="flex items-center gap-1 text-xs font-bold text-brand">
          <Icon name="lock" size={14} /> Secure
        </span>
      </div>

      <details className="border-b border-line bg-white">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 py-2">
          <span className="flex items-center gap-3">
            <span className="h-10 w-10 overflow-hidden rounded-lg">
              <ProductImage src={lines[0].image} alt="" icon={lines[0].icon} />
            </span>
            <span>
              <span className="block text-sm font-bold">
                {lines.reduce((s, l) => s + l.qty, 0)} item{lines.length > 1 || lines[0].qty > 1 ? "s" : ""}
              </span>
              <span className="block text-xs text-muted">Show order details</span>
            </span>
          </span>
          <span className="text-sm font-extrabold">{ready ? taka(ready.subtotal) : "…"}</span>
        </summary>
        <ul className="space-y-2 px-4 pb-4">
          {lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="line-clamp-1 font-semibold">
                  {l.qty} × {l.title}
                </span>
                {l.variant && <span className="block text-xs text-muted">{l.variant}</span>}
              </span>
              <span className="flex-none font-bold">{taka(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
      </details>

      <div className="space-y-3 px-4 pt-3">
        {ready && <FreeDeliveryBar subtotal={ready.subtotal} />}
        {ready && ready.problems.length > 0 && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-[#fdeceb] p-3 text-sm text-danger">
            {ready.problems.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="mt-1 font-semibold">Please update your cart before placing the order.</p>
          </div>
        )}

        {!customer && (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name="user" />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="block font-bold">Have an account?</span>
              <span className="text-muted">Log in to fill this in and track your orders.</span>
            </p>
            <div className="flex flex-none flex-col gap-1 text-right text-sm font-bold">
              <Link href="/account/login?next=/checkout" className="text-brand underline">
                Log in
              </Link>
              <Link href="/account/login?mode=signup&next=/checkout" className="text-brand underline">
                Sign up
              </Link>
            </div>
          </div>
        )}

        <Step n={1} title="Contact">
          {customer ? (
            <div className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm">
              <span className="block font-bold text-brand">Logged in as {customer.name}</span>
              <span className="text-muted">
                +880 {customer.phone.slice(1)} · verified ·{" "}
                <Link href="/account" className="font-semibold text-brand underline">
                  account
                </Link>
              </span>
            </div>
          ) : (
          <>
          <label htmlFor="phone" className={labelCls}>
            Mobile number
          </label>
          <div className="flex gap-2">
            <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line-strong bg-white px-3 focus-within:border-brand">
              <span className="text-muted">+880</span>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setCodeSent(null);
                }}
                placeholder="1712 345 678"
                className="min-w-0 flex-1 bg-transparent outline-none"
                required
              />
            </div>
            <button
              type="button"
              onClick={onSendCode}
              disabled={sending || phone.replace(/\D/g, "").length < 10}
              className="h-12 flex-none rounded-xl border border-brand bg-white px-3 text-sm font-bold text-brand disabled:border-line-strong disabled:text-muted"
            >
              {sending ? "Sending…" : codeSent ? "Resend" : "Send code"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-muted">We text a 4-digit code to confirm your order. No account needed.</p>
          {codeSent && (
            <div className="mt-3">
              <label htmlFor="code" className={labelCls}>
                4-digit code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className={`${field} tracking-[0.5em]`}
                aria-describedby="code-help"
              />
              <p id="code-help" className="mt-1.5 text-xs text-muted">
                {smsSandbox && codeSent.devCode
                  ? `Test mode: SMS is not sent yet. Your code is ${codeSent.devCode}.`
                  : "Sent by SMS. It expires in 10 minutes."}
              </p>
            </div>
          )}
          {codeError && (
            <p role="alert" className="mt-2 text-sm font-semibold text-danger">
              {codeError}
            </p>
          )}
          </>
          )}
          <label htmlFor="name" className={`${labelCls} mt-4`}>
            Full name
          </label>
          <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} required />
          <label htmlFor="email" className={`${labelCls} mt-4`}>
            Email <span className="font-medium text-muted">(optional, for a receipt)</span>
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
          />
        </Step>

        <Step n={2} title="Delivery">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="district" className={labelCls}>
                District
              </label>
              <select
                id="district"
                autoComplete="address-level1"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setArea("");
                }}
                className={field}
              >
                {Object.keys(districts).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="area" className={labelCls}>
                Area
              </label>
              <select id="area" value={area} onChange={(e) => setArea(e.target.value)} className={field} required>
                <option value="">Choose…</option>
                {districts[district].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>
          <label htmlFor="address" className={`${labelCls} mt-4`}>
            Address
          </label>
          <textarea
            id="address"
            rows={2}
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House, road, block, landmark"
            className="w-full resize-none rounded-xl border border-line-strong bg-white p-3 outline-none focus:border-brand"
            required
          />
          <label htmlFor="note" className={`${labelCls} mt-4`}>
            Note for the rider <span className="font-medium text-muted">(optional)</span>
          </label>
          <input id="note" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          {customer && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={(e) => setSaveAddress(e.target.checked)}
                className="h-5 w-5 accent-[#0E5A43]"
              />
              Save this address to my account
            </label>
          )}
          <div className="mt-4 flex items-center justify-between rounded-xl border-2 border-brand bg-[#f2f8f5] px-3.5 py-2.5">
            <span>
              <span className="block text-sm font-bold">{zone.label}</span>
              <span className="block text-xs text-muted">{zone.eta}</span>
            </span>
            <span className="text-sm font-extrabold">{ready ? (ready.fee === 0 ? "Free" : taka(ready.fee)) : "…"}</span>
          </div>
        </Step>

        <Step n={3} title="Payment">
          <fieldset>
            <legend className="sr-only">Payment method</legend>
            <div className="space-y-2">
              {payments.map((p) => {
                const on = method === p.id;
                return (
                  <label
                    key={p.id}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 ${
                      on ? "border-2 border-brand bg-[#f2f8f5]" : "border border-line-strong bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={p.id}
                      checked={on}
                      onChange={() => setMethod(p.id as Method)}
                      className="h-5 w-5 accent-[#0E5A43]"
                    />
                    <span className="flex-1">
                      <span className="block text-sm font-bold">{p.name}</span>
                      <span className="block text-xs text-muted">{p.note}</span>
                    </span>
                    <span
                      className="rounded-md px-2 py-1 text-[11px] font-extrabold text-white"
                      style={{ background: tagColor[p.id] }}
                    >
                      {p.id === "cod" ? "COD" : p.id === "card" ? "Card" : p.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {paymentSandbox && method !== "cod" && (
            <p className="mt-2 text-xs text-muted">Test mode: online payment is simulated until merchant accounts are connected.</p>
          )}
        </Step>

        <section className="rounded-2xl border border-line bg-white p-4">
          <div className="flex gap-2">
            <label htmlFor="coupon" className="sr-only">
              Coupon code
            </label>
            <input
              id="coupon"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line-strong px-3 uppercase outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={() => setCoupon(couponInput.trim())}
              className="h-11 rounded-xl bg-sand-2 px-4 text-sm font-bold"
            >
              Apply
            </button>
          </div>
          {ready?.couponError && coupon && <p className="mt-2 text-sm font-semibold text-danger">{ready.couponError}</p>}
          {ready && ready.discount > 0 && <p className="mt-2 text-sm font-semibold text-brand">Coupon {coupon} applied.</p>}
          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Subtotal" value={ready ? taka(ready.subtotal) : "…"} />
            {ready && ready.discount > 0 && <Row label="Discount" value={`−${taka(ready.discount)}`} />}
            <Row label="Delivery" value={ready ? (ready.fee === 0 ? "Free" : taka(ready.fee)) : "…"} />
          </dl>
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-[17px] font-extrabold">
            <span>Total</span>
            <span>{ready ? taka(total) : "…"}</span>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-[#fdeceb] p-3 text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-xl px-4 py-3">
          <button
            type="submit"
            disabled={placing || !ready || ready.problems.length > 0}
            className="h-13 w-full rounded-2xl bg-brand py-3.5 text-base font-bold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {placing ? "Placing your order…" : `${ctaVerb}${ready ? ` · ${taka(total)}` : ""}`}
          </button>
        </div>
      </div>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="mb-3.5 flex items-center gap-2 text-base font-extrabold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[13px] text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
