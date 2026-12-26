import { accountFor, fail, returnWithError, returnWithUser } from "@/lib/app-auth";
import { baseUrl } from "@/lib/base-url";
import { identityFrom, isProvider, readState } from "@/lib/oauth";

type Context = { params: Promise<{ provider: string }> };
// Always a GET afterwards, also when Apple came with a POST
const go = (url: string) => new Response(null, { status: 303, headers: { Location: url } });

async function finish(req: Request, { params }: Context, answer: { get(name: string): unknown }) {
  const { provider } = await params;
  const text = (name: string) => String(answer.get(name) ?? "");
  const state = text("state");
  const login = isProvider(provider) ? readState(provider, state) : null;
  if (!login || !isProvider(provider)) return fail("This login has expired. Please go back to Noor and try again.");
  if (!text("code")) return go(returnWithError(login, "cancelled"));
  try {
    let appleName: string | undefined;
    if (text("user")) {
      const { name } = JSON.parse(text("user")) as { name?: { firstName?: string; lastName?: string } };
      appleName = [name?.firstName, name?.lastName].filter(Boolean).join(" ") || undefined;
    }
    const redirectUri = `${baseUrl(req)}/api/app/auth/oauth/${provider}/callback`;
    const user = await accountFor(await identityFrom(provider, text("code"), state, redirectUri, appleName));
    return go(await returnWithUser(login, user));
  } catch (err) {
    console.error(`${provider} login failed`, err);
    return go(returnWithError(login, "failed"));
  }
}

export const GET = (req: Request, ctx: Context) => finish(req, ctx, new URL(req.url).searchParams);
/** Apple */
export const POST = async (req: Request, ctx: Context) => finish(req, ctx, await req.formData());
