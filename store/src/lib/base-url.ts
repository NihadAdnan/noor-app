import "server-only";
import { store } from "./config";

/** Public address of this site, without a slash at the end. */
export function baseUrl(req: Request) {
  if (store.siteUrl && !store.siteUrl.includes("localhost")) return store.siteUrl.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  return new URL(req.url).origin;
}
