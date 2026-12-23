import "server-only";
import { cookies, headers } from "next/headers";
import { companionApp } from "./config";

/** Should this visitor see the "Get the Noor app" bar / card? */
export async function appPromoState() {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const inApp = h.get("x-noor-app") === "1" || jar.get(companionApp.inAppCookie)?.value === "2"; // "1" = old 90-day cookie, ignored
  return {
    showCard: !inApp,
    showBar: !inApp && jar.get(companionApp.dismissCookie)?.value !== "hide",
  };
}
