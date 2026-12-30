import { NextResponse, type NextRequest } from "next/server";

/**
 * Links opened from the Noor app carry ?utm_source=noor-app. Remember that in a short-lived cookie
 * so the store doesn't advertise the app to people who are browsing from inside it.
 * Kept short (30 min) on purpose: the app opens the store in a Chrome Custom Tab, which shares
 * cookies with the phone's Chrome, so a long cookie would hide the advert in normal Chrome too.
 * They also carry the language and theme of the app (&lang=bn&theme=dark), so the shop opens the same way.
 * Runs only on those links (see matcher), so ordinary page views skip it.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-noor-app", "1"); // lets this very request render without the promo
  const { searchParams } = request.nextUrl;
  const lang = searchParams.get("lang");
  const theme = searchParams.get("theme");
  const hasLang = lang === "bn" || lang === "en";
  const hasTheme = theme === "dark" || theme === "light";
  if (hasLang) headers.set("x-noor-lang", lang);
  if (hasTheme) headers.set("x-noor-theme", theme);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set("noor_app", "2", { path: "/", maxAge: 60 * 30, sameSite: "lax" });
  const year = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" } as const;
  if (hasLang) res.cookies.set("bk_lang", lang, year);
  if (hasTheme) res.cookies.set("bk_theme", theme, year);
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/|api/|uploads/|products/).*)",
      has: [{ type: "query", key: "utm_source", value: "noor-app" }],
    },
  ],
};
