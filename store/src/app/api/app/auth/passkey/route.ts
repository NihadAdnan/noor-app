import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { fail, loginOptions, putOnce, readBrowserLogin, readJson, reply, returnWithUser, takeOnce, tooMany } from "@/lib/app-auth";
import { baseUrl } from "@/lib/base-url";

/*
 * Passkeys (fingerprint, face or screen lock), used by the page /app-login.
 * Each step is a POST: options → the phone asks for the fingerprint → verify → back to the app.
 */

const { appPasskeys, appUsers } = schema;
const body = z.object({
  step: z.enum(["create", "created", "use", "used"]),
  challenge: z.string(),
  return: z.string(),
  name: z.string().trim().max(60).optional(),
  ticket: z.string().max(100).optional(),
  response: z.looseObject({ id: z.string() }).optional(),
});

export async function POST(req: Request) {
  if (!loginOptions().passkey) return fail("This way to log in is not available.", 503);
  const input = body.safeParse(await readJson(req));
  if (!input.success) return fail("Please start again from Noor.");
  const { step, name, ticket, response } = input.data;
  const login = readBrowserLogin(new Map([["challenge", input.data.challenge], ["return", input.data.return]]) as unknown as URLSearchParams);
  if (!login) return fail("Please start again from Noor.");
  if (tooMany(req, "passkey", 40)) return fail("Too many tries. Please wait a few minutes.", 429);
  const origin = baseUrl(req);
  const rpID = new URL(origin).hostname;

  if (step === "create") {
    const options = await generateRegistrationOptions({
      rpName: "Noor",
      rpID,
      userName: name || "My Noor account",
      attestationType: "none",
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    return reply({ options, ticket: await putOnce({ kind: "create", challenge: options.challenge, name: name ?? "" }) });
  }
  if (step === "use") {
    const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
    return reply({ options, ticket: await putOnce({ kind: "use", challenge: options.challenge }) });
  }

  const saved = ticket ? await takeOnce(ticket) : null;
  if (!saved || !response || saved.kind !== (step === "created" ? "create" : "use")) return fail("That took too long. Please try again.");
  const expected = { expectedChallenge: String(saved.challenge), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true };
  try {
    if (step === "created") {
      const { verified, registrationInfo } = await verifyRegistrationResponse({
        ...expected, response: response as unknown as RegistrationResponseJSON,
      });
      if (!verified || !registrationInfo) return fail("Your phone did not confirm the passkey.");
      const { credential } = registrationInfo;
      const user = await db.transaction(async (tx) => {
        const created = (await tx.insert(appUsers).values({ name: String(saved.name) }).returning())[0];
        await tx.insert(appPasskeys).values({
          id: credential.id, userId: created.id, publicKey: Buffer.from(credential.publicKey),
          counter: credential.counter, transports: credential.transports ?? [],
        });
        return created;
      });
      return reply({ url: await returnWithUser(login, user) });
    }
    const row = await db
      .select({ passkey: appPasskeys, user: appUsers })
      .from(appPasskeys)
      .innerJoin(appUsers, eq(appUsers.id, appPasskeys.userId))
      .where(eq(appPasskeys.id, response.id))
      .then((r) => r[0]);
    if (!row) return fail("This passkey is not known here. Create a new one instead.");
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      ...expected,
      response: response as unknown as AuthenticationResponseJSON,
      credential: {
        id: row.passkey.id, publicKey: new Uint8Array(row.passkey.publicKey), counter: row.passkey.counter,
        transports: row.passkey.transports as AuthenticatorTransport[],
      },
    });
    if (!verified) return fail("Your phone did not confirm the passkey.");
    await db.update(appPasskeys).set({ counter: authenticationInfo.newCounter }).where(eq(appPasskeys.id, row.passkey.id));
    return reply({ url: await returnWithUser(login, row.user) });
  } catch (err) {
    console.error("passkey", err);
    return fail("The passkey could not be checked. Please try again.");
  }
}
