"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useT } from "@/components/lang";
import { latinDigits } from "@/lib/format";
import { login, register, resetPassword, sendResetCode, sendSignupCode } from "../actions";

type Mode = "login" | "signup" | "reset";

const field = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-ink outline-none focus:border-brand";
const labelCls = "mb-1.5 block text-[13px] font-bold";

export function AuthForm({
  next,
  initialMode,
  smsWorks,
  fromCheckout,
}: {
  next: string;
  initialMode: "login" | "signup";
  smsWorks: boolean;
  fromCheckout: boolean;
}) {
  const router = useRouter();
  const { t } = useT();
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
      setError({ text: t("Tap “Send code” to verify your number first."), field: "phone" });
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

  const title = mode === "login" ? t("Log in") : mode === "signup" ? t("Create your account") : "Reset your password";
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
          <p className="font-bold">{t("Log in to place your order")}</p>
          <p className="mt-0.5">
            {t("New here? Create a free account in a minute. We remember your address and you can track every order.")}
          </p>
        </div>
      )}

      {smsWorks && mode !== "reset" && (
        <div role="tablist" aria-label={t("My account")} className="mb-5 grid grid-cols-2 rounded-2xl bg-sand-2 p-1">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`h-11 rounded-xl text-sm font-bold ${mode === m ? "bg-surface text-brand shadow-sm" : "text-muted"}`}
            >
              {m === "login" ? t("Log in") : t("Create account")}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-line bg-surface p-5">
        <h1 className="text-xl font-extrabold">{title}</h1>
        <p className="mt-1 text-sm text-muted">
          {mode === "login"
            ? t("Use the mobile number and password you signed up with.")
            : mode === "signup"
              ? t("We text a code once to confirm your number. After that you log in with your password.")
              : t("We text a code to your number, then you choose a new password.")}
        </p>

        {mode === "signup" && (
          <>
            <label htmlFor="name" className={`${labelCls} mt-5`}>
              {t("Full name")}
            </label>
            <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
            {errFor("name")}
          </>
        )}

        <label htmlFor="phone" className={`${labelCls} mt-5`}>
          {t("Mobile number")}
        </label>
        <div className="flex gap-2">
          <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 focus-within:border-brand">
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
              disabled={busy || latinDigits(phone).replace(/\D/g, "").length < 10}
              className="h-12 flex-none rounded-xl border border-brand bg-surface px-3 text-sm font-bold text-brand disabled:border-line-strong disabled:text-muted"
            >
              {codeSent ? t("Resend") : t("Send code")}
            </button>
          )}
        </div>
        {errFor("phone")}

        {mode !== "login" && codeSent && (
          <>
            <label htmlFor="code" className={`${labelCls} mt-4`}>
              {t("4-digit code")}
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(latinDigits(e.target.value).replace(/\D/g, ""))}
              className={`${field} tracking-[0.5em]`}
            />
            <p className="mt-1.5 text-xs text-muted">
              {codeSent.devCode
                ? t("On this test computer no SMS is sent. Your code is {code}.", { code: codeSent.devCode })
                : t("Sent by SMS. It expires in 10 minutes.")}
            </p>
            {errFor("code")}
          </>
        )}

        <label htmlFor="password" className={`${labelCls} mt-4`}>
          {mode === "login" ? t("Password") : mode === "signup" ? t("Choose a password") : t("New password")}
        </label>
        <div className="flex h-12 items-center rounded-xl border border-line-strong bg-surface pr-1 focus-within:border-brand">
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
            className="h-11 rounded-lg px-3 text-sm font-bold text-brand"
            aria-pressed={showPw}
          >
            {showPw ? t("Hide") : t("Show")}
          </button>
        </div>
        {mode !== "login" && <p className="mt-1.5 text-xs text-muted">{t("At least 6 characters.")}</p>}
        {errFor("password")}

        {error && !["name", "phone", "code", "password"].includes(error.field ?? "") && (
          <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm font-semibold text-danger">
            {error.text}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 h-12 w-full rounded-2xl bg-brand text-base font-bold text-on-brand hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? t("Please wait…") : mode === "login" ? t("Log in") : mode === "signup" ? t("Create account") : t("Save new password")}
        </button>

        <div className="mt-4 flex items-center justify-between text-sm">
          {mode === "login" && !smsWorks ? (
            <span />
          ) : mode === "login" ? (
            <button type="button" onClick={() => switchMode("reset")} className="min-h-11 font-semibold text-brand">
              {t("Forgot password?")}
            </button>
          ) : mode === "reset" ? (
            <button type="button" onClick={() => switchMode("login")} className="flex min-h-11 items-center gap-1 font-semibold text-brand">
              <Icon name="back" size={16} /> {t("Back to log in")}
            </button>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-1 text-xs text-muted">
            <Icon name="lock" size={13} /> {t("Secure")}
          </span>
        </div>
      </form>
      {!smsWorks && (
        <p className="mt-4 text-sm text-muted">
          {t("New accounts and new passwords need a code by SMS, which is not available yet. You can order without an account.")}
        </p>
      )}

      {fromCheckout && mode !== "reset" && (
        <div className="mt-5">
          <div className="flex items-center gap-3 text-xs font-semibold text-muted">
            <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
          </div>
          <Link
            href="/checkout?guest=1"
            className="mt-4 flex h-12 items-center justify-center rounded-2xl border border-line-strong bg-surface text-sm font-bold text-ink hover:bg-sand-2"
          >
            {t("Continue as guest")}
          </Link>
          {smsWorks && <p className="mt-2 text-center text-xs text-muted">{t("We’ll confirm your phone number with a code instead.")}</p>}
        </div>
      )}
    </div>
  );
}
