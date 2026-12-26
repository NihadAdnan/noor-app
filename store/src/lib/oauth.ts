import "server-only";
import crypto from "node:crypto";
import type { BrowserLogin, Identity } from "./app-auth";
import { hmac, safeEqual } from "./secret";

/*
 * Google, Apple and Facebook log-in for the Noor app (OAuth 2 authorization code flow).
 * A provider is offered once its keys are set; see "Noor app accounts" in README.md.
 */

export const PROVIDERS = ["google", "apple", "facebook"] as const;
export type Provider = (typeof PROVIDERS)[number];

const env = process.env;
const REQUIRED: Record<Provider, string[]> = {
  google: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  apple: ["APPLE_CLIENT_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY"],
  facebook: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
};
export const oauthReady = (p: Provider) => REQUIRED[p].every((k) => !!env[k]);
export const isProvider = (p: string): p is Provider => (PROVIDERS as readonly string[]).includes(p);

/* The state travels through the provider and back, signed so that it can't be changed. */
interface State extends BrowserLogin {
  provider: Provider;
  exp: number;
}
export function packState(provider: Provider, login: BrowserLogin) {
  const state: State = { ...login, provider, exp: Date.now() + 10 * 60 * 1000 };
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return `${body}.${hmac(`oauth:${body}`)}`;
}
export function readState(provider: Provider, value: string): BrowserLogin | null {
  const [body, signature] = value.split(".");
  if (!body || !signature || !safeEqual(signature, hmac(`oauth:${body}`))) return null;
  const state = JSON.parse(Buffer.from(body, "base64url").toString()) as State;
  return state.provider === provider && state.exp > Date.now() ? { challenge: state.challenge, returnTo: state.returnTo } : null;
}
const nonceFor = (state: string) => crypto.createHash("sha256").update(state).digest("base64url");

export function authorizeUrl(provider: Provider, state: string, redirectUri: string) {
  const to = (url: string, params: Record<string, string>) =>
    `${url}?${new URLSearchParams({ response_type: "code", redirect_uri: redirectUri, state, ...params })}`;
  switch (provider) {
    case "google":
      return to("https://accounts.google.com/o/oauth2/v2/auth", {
        client_id: env.GOOGLE_CLIENT_ID!, scope: "openid email profile", prompt: "select_account", nonce: nonceFor(state),
      });
    case "apple":
      // Apple sends name and email only as a form post
      return to("https://appleid.apple.com/auth/authorize", {
        client_id: env.APPLE_CLIENT_ID!, scope: "name email", response_mode: "form_post", nonce: nonceFor(state),
      });
    case "facebook":
      return to("https://www.facebook.com/dialog/oauth", { client_id: env.FACEBOOK_APP_ID!, scope: "public_profile" });
  }
}

/** Apple wants a short-lived signed token instead of a fixed secret. */
function appleSecret() {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: "ES256", kid: env.APPLE_KEY_ID })}.${part({
    iss: env.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: env.APPLE_CLIENT_ID,
  })}`;
  const key = env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n");
  return `${body}.${crypto.sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as Record<string, unknown>;
}

/** Turns the provider's code into a verified identity. `appleName` comes with Apple's first log-in only. */
export async function identityFrom(
  provider: Provider, code: string, state: string, redirectUri: string, appleName?: string,
): Promise<Identity> {
  if (provider === "facebook") {
    const token = await getJson("https://graph.facebook.com/oauth/access_token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: env.FACEBOOK_APP_ID!, client_secret: env.FACEBOOK_APP_SECRET!, redirect_uri: redirectUri, code,
      }),
    });
    const me = await getJson("https://graph.facebook.com/me?fields=id,name", {
      headers: { authorization: `Bearer ${token.access_token}` },
    });
    if (!me.id) throw new Error("Facebook sent no id");
    return { provider, subject: String(me.id), name: me.name ? String(me.name) : undefined };
  }

  const google = provider === "google";
  const token = await getJson(google ? "https://oauth2.googleapis.com/token" : "https://appleid.apple.com/auth/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: (google ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID)!,
      client_secret: google ? env.GOOGLE_CLIENT_SECRET! : appleSecret(),
      redirect_uri: redirectUri, grant_type: "authorization_code", code,
    }),
  });
  // Received straight from the provider over HTTPS, so its signature needs no separate check (OpenID Connect 3.1.3.7)
  const claims = JSON.parse(Buffer.from(String(token.id_token).split(".")[1], "base64url").toString()) as Record<string, unknown>;
  const issuers = google ? ["https://accounts.google.com", "accounts.google.com"] : ["https://appleid.apple.com"];
  if (
    !issuers.includes(String(claims.iss)) ||
    claims.aud !== (google ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID) ||
    claims.nonce !== nonceFor(state) ||
    Number(claims.exp) * 1000 < Date.now() ||
    !claims.sub
  ) {
    throw new Error(`${provider}: unexpected id token`);
  }
  const verified = claims.email_verified === true || claims.email_verified === "true";
  return {
    provider,
    subject: String(claims.sub),
    name: google ? (claims.name ? String(claims.name) : undefined) : appleName,
    email: verified && claims.email ? String(claims.email).toLowerCase() : undefined,
  };
}
