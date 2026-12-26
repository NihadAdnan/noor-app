"use client";

import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";

export function PasskeyLogin({ challenge, returnTo }: { challenge: string; returnTo: string }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneUrl, setDoneUrl] = useState("");

  const post = async (body: object) => {
    const res = await fetch("/api/app/auth/passkey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ challenge, return: returnTo, ...body }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };

  const run = async (create: boolean) => {
    setBusy(true);
    setError("");
    try {
      const { options, ticket } = await post(create ? { step: "create", name } : { step: "use" });
      const response = create
        ? await startRegistration({ optionsJSON: options })
        : await startAuthentication({ optionsJSON: options });
      const { url } = await post({ step: create ? "created" : "used", ticket, response });
      setDoneUrl(url);
      window.location.href = url;
    } catch (e) {
      const err = e as Error;
      setError(
        err.name === "NotAllowedError"
          ? create ? "The passkey was not created. Please try again." : "No passkey was chosen. If this is your first time, create one."
          : err.name === "NotSupportedError" ? "This browser does not support passkeys." : err.message,
      );
    }
    setBusy(false);
  };

  // Some browsers open an app only after a tap
  if (doneUrl) {
    return (
      <>
        <h1>You are logged in</h1>
        <p>Noor should open by itself.</p>
        <a href={doneUrl} data-main>Return to Noor</a>
      </>
    );
  }
  return (
    <>
      <h1>{creating ? "Create a passkey" : "Log in with a passkey"}</h1>
      <p>Use your fingerprint, face or screen lock. There is no password to remember.</p>
      {creating ? (
        <form onSubmit={(e) => { e.preventDefault(); void run(true); }}>
          <label htmlFor="name">Your name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" autoFocus required />
          <button data-main disabled={busy}>{busy ? "Waiting for your phone…" : "Create passkey"}</button>
          <button type="button" onClick={() => setCreating(false)} disabled={busy}>I already have one</button>
        </form>
      ) : (
        <>
          <button data-main onClick={() => run(false)} disabled={busy}>{busy ? "Waiting for your phone…" : "Use my passkey"}</button>
          <button onClick={() => setCreating(true)} disabled={busy}>First time? Create a passkey</button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
