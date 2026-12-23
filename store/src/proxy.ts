import { NextResponse, type NextRequest } from "next/server";

/**
 * Links opened from the Noor app carry ?utm_source=noor-app. Remember that in a short-lived cookie
 * so the store doesn't advertise the app to people who are browsing from inside it.
 * Kept short (30 min) on purpose: the app opens the store in a Chrome Custom Tab, which shares
 * cookies with the phone's Chrome, so a long cookie would hide the advert in normal Chrome too.
 * Runs only on those links (see matcher), so ordinary page views skip it.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-noor-app", "1"); // lets this very request render without the promo
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set("noor_app", "2", { path: "/", maxAge: 60 * 30, sameSite: "lax" });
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
