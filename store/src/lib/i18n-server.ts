import "server-only";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, THEME_COOKIE, translator, type Lang } from "./i18n";

/** The chosen language. Links from the Noor app carry its language (see src/proxy.ts); a Bangla browser gets Bangla. */
export async function getLang(): Promise<Lang> {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const chosen = h.get("x-noor-lang") ?? jar.get(LANG_COOKIE)?.value;
  if (chosen === "bn" || chosen === "en") return chosen;
  return h.get("accept-language")?.trim().toLowerCase().startsWith("bn") ? "bn" : "en";
}

export const getT = async () => translator(await getLang());

/** Dark first, like the app. */
export async function getTheme(): Promise<"dark" | "light"> {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  return (h.get("x-noor-theme") ?? jar.get(THEME_COOKIE)?.value) === "light" ? "light" : "dark";
}
