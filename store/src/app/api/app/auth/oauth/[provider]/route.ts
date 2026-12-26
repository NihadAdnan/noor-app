import { fail, loginOptions, readBrowserLogin, returnWithError, tooMany } from "@/lib/app-auth";
import { baseUrl } from "@/lib/base-url";
import { authorizeUrl, isProvider, packState } from "@/lib/oauth";

/** Sends the phone's browser to Google (or another provider that is turned on). */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const login = readBrowserLogin(new URL(req.url).searchParams);
  if (!login || !isProvider(provider)) return fail("This login link is not valid. Please go back to Noor and try again.");
  if (!loginOptions()[provider]) return Response.redirect(returnWithError(login, "unavailable"));
  if (tooMany(req, "oauth", 30)) return Response.redirect(returnWithError(login, "busy"));
  return Response.redirect(
    authorizeUrl(provider, packState(provider, login), `${baseUrl(req)}/api/app/auth/oauth/${provider}/callback`),
  );
}
