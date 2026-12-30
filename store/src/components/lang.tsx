"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState } from "react";
import { LANG_COOKIE, THEME_COOKIE, translator, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  return useMemo(() => translator(lang), [lang]);
}

function remember(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/** Switches between English and Bangla. Shows the other language's own name. */
export function LangButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const lang = useContext(LangContext);
  const other = lang === "bn" ? "en" : "bn";
  return (
    <button
      type="button"
      lang={other}
      className={className}
      onClick={() => {
        remember(LANG_COOKIE, other);
        document.documentElement.lang = other;
        router.refresh();
      }}
    >
      {other === "bn" ? "বাংলা" : "English"}
    </button>
  );
}

export function ThemeButton({ initial, className = "" }: { initial: "dark" | "light"; className?: string }) {
  const { t } = useT();
  const [theme, setTheme] = useState(initial);
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const next = theme === "dark" ? "light" : "dark";
        remember(THEME_COOKIE, next);
        document.documentElement.dataset.theme = next;
        setTheme(next);
      }}
    >
      {theme === "dark" ? t("Light mode") : t("Dark mode")}
    </button>
  );
}
