import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentCustomer } from "@/lib/customer-auth";
import { getT } from "@/lib/i18n-server";
import { smsWorks } from "@/lib/services";
import { AuthForm } from "./auth-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("Log in or create an account"), robots: { index: false } };
}

/** Only same-site paths, so ?next= can't send people to another website. */
function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && /^\/(?![/\\])/.test(s) ? s : "/account";
}

export default async function LoginPage({ searchParams }: PageProps<"/account/login">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentCustomer()) redirect(next);
  const mode = sp.mode === "signup" && smsWorks() ? "signup" : "login";
  return <AuthForm next={next} initialMode={mode} smsWorks={smsWorks()} fromCheckout={next === "/checkout"} />;
}
