import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentCustomer } from "@/lib/customer-auth";
import { smsSandbox } from "@/lib/sms";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Log in or create an account", robots: { index: false } };

/** Only same-site paths, so ?next= can't send people to another website. */
function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") ? s : "/account";
}

export default async function LoginPage({ searchParams }: PageProps<"/account/login">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentCustomer()) redirect(next);
  const mode = sp.mode === "signup" ? "signup" : "login";
  return <AuthForm next={next} initialMode={mode} smsSandbox={smsSandbox()} fromCheckout={next === "/checkout"} />;
}
