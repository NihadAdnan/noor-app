import { loginOptions, preflight, reply } from "@/lib/app-auth";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

/** Ways to log in that work on this server. */
export const GET = () => reply(loginOptions());
