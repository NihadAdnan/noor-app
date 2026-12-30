"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useT } from "@/components/lang";
import { logout, updateProfile } from "./actions";

const field = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-ink outline-none focus:border-brand";
const labelCls = "mb-1.5 block text-[13px] font-bold";

type Profile = { name: string; email: string; district: string; area: string; address: string };

export function ProfileForm({ districts, initial }: { districts: Record<string, string[]>; initial: Profile }) {
  const router = useRouter();
  const { t, tr } = useT();
  const [p, setP] = useState<Profile>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setP((prev) => ({ ...prev, [k]: e.target.value, ...(k === "district" ? { area: "" } : {}) }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await updateProfile(p);
      setMsg(r.ok ? { ok: true, text: t("Saved. Checkout will fill this in for you.") } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-base font-extrabold">{t("Profile & delivery address")}</h2>
      <label htmlFor="name" className={`${labelCls} mt-4`}>
        {t("Full name")}
      </label>
      <input id="name" autoComplete="name" value={p.name} onChange={set("name")} className={field} />
      <label htmlFor="email" className={`${labelCls} mt-4`}>
        {t("Email")} <span className="font-medium text-muted">{t("(optional)")}</span>
      </label>
      <input id="email" type="email" autoComplete="email" value={p.email} onChange={set("email")} className={field} />
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="district" className={labelCls}>
            {t("District")}
          </label>
          <select id="district" value={p.district} onChange={set("district")} className={field}>
            <option value="">{t("Choose…")}</option>
            {Object.keys(districts).map((d) => (
              <option key={d} value={d}>
                {tr(d)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="area" className={labelCls}>
            {t("Area")}
          </label>
          <select id="area" value={p.area} onChange={set("area")} className={field} disabled={!p.district}>
            <option value="">{t("Choose…")}</option>
            {(districts[p.district] ?? []).map((a) => (
              <option key={a} value={a}>
                {tr(a)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor="address" className={`${labelCls} mt-4`}>
        {t("Address")}
      </label>
      <textarea
        id="address"
        rows={2}
        value={p.address}
        onChange={set("address")}
        placeholder={t("House, road, block, landmark")}
        className="w-full resize-none rounded-xl border border-line-strong bg-surface p-3 outline-none focus:border-brand"
      />
      {msg && (
        <p role="status" className={`mt-3 text-sm font-semibold ${msg.ok ? "text-brand" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 h-12 w-full rounded-2xl bg-brand font-bold text-on-brand hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? t("Saving…") : t("Save")}
      </button>
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const { t } = useT();
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        start(async () => {
          await logout();
          router.replace("/");
          router.refresh();
        })
      }
      className="flex h-11 flex-none items-center gap-1.5 rounded-xl bg-white/15 px-3 text-sm font-bold"
    >
      <Icon name="logout" size={16} /> {t("Log out")}
    </button>
  );
}
