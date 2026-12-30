import { BN, type Key } from "./bn";

/** The shop in English and Bangla. In a server component use getT() from i18n-server.ts, in a client component useT(). */
export type Lang = "en" | "bn";
export const LANG_COOKIE = "bk_lang";
export const THEME_COOKIE = "bk_theme";

type Vars = Record<string, string | number>;

const toBangla = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

export function translator(lang: Lang) {
  const isBn = lang === "bn";
  const digits = (v: string | number) => (isBn ? toBangla(String(v)) : String(v));
  const fill = (text: string, vars?: Vars) =>
    vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => (typeof vars[k] === "number" ? digits(vars[k]) : String(vars[k] ?? ""))) : text;
  const date = (d: Date, options: Intl.DateTimeFormatOptions) =>
    d.toLocaleString(isBn ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka", ...options });
  return {
    lang,
    digits,
    /** A text of the shop itself. Every key needs its Bangla in bn.ts. */
    t: (key: Key, vars?: Vars) => fill(isBn ? BN[key] : key, vars),
    /** Text from the database, such as a product title: Bangla when we have it, otherwise as it is. */
    tr: (text: string) => (isBn ? ((BN as Record<string, string>)[text] ?? text) : text),
    taka: (n: number) => "৳" + digits(Math.round(n).toLocaleString("en-US")),
    phone: (p: string) => digits(`+880 ${p.slice(1, 5)} ${p.slice(5, 8)} ${p.slice(8)}`),
    day: (d: Date) => date(d, { day: "numeric", month: "short", year: "numeric" }),
    dayAndTime: (d: Date) => {
      if (!isBn) return date(d, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
      const [h, m] = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }).split(":");
      const hour = Number(h);
      const part = hour < 4 || hour >= 20 ? "রাত" : hour < 6 ? "ভোর" : hour < 12 ? "সকাল" : hour < 15 ? "দুপুর" : hour < 18 ? "বিকাল" : "সন্ধ্যা";
      return `${date(d, { day: "numeric", month: "short" })}, ${part} ${digits(`${hour % 12 || 12}:${m}`)}`;
    },
    weekday: (d: Date) => date(d, { weekday: "short", day: "numeric", month: "short" }),
  };
}

export type Translator = ReturnType<typeof translator>;
