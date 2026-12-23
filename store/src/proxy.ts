import { NextResponse, type NextRequest } from "next/server";

/**
 * Links opened from the Noor app carry ?utm_source=noor-app. Remember that in a cookie so the
 * store doesn't advertise the app to people who are already using it.
 * Runs only on those links (see matcher), so ordinary page views skip it.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-noor-app", "1"); // lets this very request render without the promo
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set("noor_app", "1", { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });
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
