import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loginOptions, readBrowserLogin } from "@/lib/app-auth";
import { PasskeyLogin } from "./passkey-login";
import styles from "./login.module.css";

export const metadata: Metadata = { title: { absolute: "Log in to Noor" }, robots: { index: false } };

/** Passkey log-in for the Noor app. The app opens it in the phone's browser. */
export default async function AppLogin({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!loginOptions().passkey) notFound();
  const params = await searchParams;
  const get = (name: string) => (typeof params[name] === "string" ? params[name] : null);
  const login = readBrowserLogin({ get });
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <svg viewBox="16 16 76 76" width="64" height="64" aria-hidden="true" className={styles.logo}>
          <rect x="16" y="16" width="76" height="76" rx="20" fill="#262F6B" />
          <path d="M51.01,32.14 A23,23 0 1,0 75.71,60.96 A19,19 0 0,1 51.01,32.14 Z" fill="#E8C97F" />
        </svg>
        {login ? (
          <PasskeyLogin challenge={login.challenge} returnTo={login.returnTo} />
        ) : (
          <>
            <h1>This link has expired</h1>
            <p>Please go back to Noor and choose Passkey again.</p>
          </>
        )}
      </div>
    </main>
  );
}
