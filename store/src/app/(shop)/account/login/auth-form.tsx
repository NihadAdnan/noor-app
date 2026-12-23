"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { login, register, resetPassword, sendResetCode, sendSignupCode } from "../actions";

type Mode = "login" | "signup" | "reset";

const field = "h-12 w-full rounded-xl border border-line-strong bg-white px-3 text-ink outline-none focus:border-brand";
const labelCls = "mb-1.5 block text-[13px] font-bold";

export function AuthForm({
  next,
  initialMode,
  smsSandbox,
  fromCheckout,
}: {
  next: string;
  initialMode: "login" | "signup";
  smsSandbox: boolean;
  fromCheckout: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState<{ devCode?: string } | null>(null);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const [busy, start] = useTransition();

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setCode("");
    setCodeSent(null);
  }

  function done() {
    router.replace(next);
    router.refresh();
  }

  function onSendCode() {
    setError(null);
    start(async () => {
      const r = mode === "signup" ? await sendSignupCode(phone) : await sendResetCode(phone);
      if (r.ok) setCodeSent({ devCode: r.devCode });
      else setError({ text: r.error, field: r.field });
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode !== "login" && !codeSent) {
      setError({ text: "Tap “Send code” to verify your number first.", field: "phone" });
      return;
    }
    start(async () => {
      const r =
        mode === "login"
          ? await login({ phone, password })
          : mode === "signup"
            ? await register({ name, phone, code, password })
            : await resetPassword({ phone, code, password });
      if (r.ok) done();
      else setError({ text: r.error, field: r.field });
    });
  }

  const title = mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : "Reset your password";
  const errFor = (f: string) =>
    error?.field === f ? (
      <p role="alert" className="mt-2 text-sm font-semibold text-danger">
        {error.text}
      </p>
    ) : null;

  return (
    <div className="mx-auto max-w-md px-4 pb-12 pt-5">
      {fromCheckout && (
        <div className="mb-4 rounded-xl bg-brand-soft p-3.5 text-sm text-brand">
          <p className="font-bold">Almost there — log in to place your order</p>
          <p className="mt-0.5">
            New here? Create a free account in a minute. We remember your address and you can track every order.
          </p>
        </div>
      )}

      {mode !== "reset" && (
        <div role="tablist" aria-label="Account" className="mb-5 grid grid-cols-2 rounded-2xl bg-sand-2 p-1">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`h-11 rounded-xl text-sm font-bold ${mode === m ? "bg-white text-brand shadow-sm" : "text-muted"}`}
            >
              {m === "login" ? "Log in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-line bg-white p-5">
        <h1 className="text-xl font-extrabold">{title}</h1>
        <p className="mt-1 text-sm text-muted">
          {mode === "login"
            ? "Use the mobile number and password you signed up with."
            : mode === "signup"
              ? "We text a code once to confirm your number. After that you log in with your password."
              : "We text a code to your number, then you choose a new password."}
        </p>

        {mode === "signup" && (
          <>
            <label htmlFor="name" className={`${labelCls} mt-5`}>
              Full name
            </label>
            <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
            {errFor("name")}
          </>
        )}

        <label htmlFor="phone" className={`${labelCls} mt-5`}>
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
            />
          </div>
          {mode !== "login" && (
            <button
              type="button"
              onClick={onSendCode}
              disabled={busy || phone.replace(/\D/g, "").length < 10}
              className="h-12 flex-none rounded-xl border border-brand bg-white px-3 text-sm font-bold text-brand disabled:border-line-strong disabled:text-muted"
            >
              {codeSent ? "Resend" : "Send code"}
            </button>
          )}
        </div>
        {errFor("phone")}

        {mode !== "login" && codeSent && (
          <>
            <label htmlFor="code" className={`${labelCls} mt-4`}>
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
            />
            <p className="mt-1.5 text-xs text-muted">
              {smsSandbox && codeSent.devCode
                ? `Test mode: SMS is not sent yet. Your code is ${codeSent.devCode}.`
                : "Sent by SMS. It expires in 10 minutes."}
            </p>
            {errFor("code")}
          </>
        )}

        <label htmlFor="password" className={`${labelCls} mt-4`}>
          {mode === "login" ? "Password" : mode === "signup" ? "Choose a password" : "New password"}
        </label>
        <div className="flex h-12 items-center rounded-xl border border-line-strong bg-white pr-1 focus-within:border-brand">
          <input
            id="password"
            type={showPw ? "text" : "password"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-full min-w-0 flex-1 rounded-xl bg-transparent px-3 outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="h-10 rounded-lg px-3 text-sm font-bold text-brand"
            aria-pressed={showPw}
          >
            {showPw ? "Hide" : "Show"}
          </button>
        </div>
        {mode !== "login" && <p className="mt-1.5 text-xs text-muted">At least 6 characters.</p>}
        {errFor("password")}

        {error && !["name", "phone", "code", "password"].includes(error.field ?? "") && (
          <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-[#fdeceb] p-3 text-sm font-semibold text-danger">
            {error.text}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 h-12 w-full rounded-2xl bg-brand text-base font-bold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Please wait…" : mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Save new password"}
        </button>

        <div className="mt-4 flex items-center justify-between text-sm">
          {mode === "login" ? (
            <button type="button" onClick={() => switchMode("reset")} className="font-semibold text-brand">
              Forgot password?
            </button>
          ) : mode === "reset" ? (
            <button type="button" onClick={() => switchMode("login")} className="flex items-center gap-1 font-semibold text-brand">
              <Icon name="back" size={16} /> Back to log in
            </button>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-1 text-xs text-muted">
            <Icon name="lock" size={13} /> Secure
          </span>
        </div>
      </form>

      {fromCheckout && mode !== "reset" && (
        <div className="mt-5">
          <div className="flex items-center gap-3 text-xs font-semibold text-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <Link
            href="/checkout?guest=1"
            className="mt-4 flex h-12 items-center justify-center rounded-2xl border border-line-strong bg-white text-sm font-bold text-ink hover:bg-sand-2"
          >
            Continue as guest
          </Link>
          <p className="mt-2 text-center text-xs text-muted">We’ll confirm your phone number with a code instead.</p>
        </div>
      )}
    </div>
  );
}
