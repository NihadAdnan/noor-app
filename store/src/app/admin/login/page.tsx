import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { checkPassword, isAdmin, startAdminSession } from "@/lib/admin-auth";
import { store } from "@/lib/config";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };
export const dynamic = "force-dynamic";

const attempts = new Map<string, { n: number; until: number }>();

async function login(formData: FormData) {
  "use server";
  const key = "admin"; // single shared password; slow down guessing globally
  const a = attempts.get(key);
  if (a && a.until > Date.now()) redirect("/admin/login?e=wait");
  if (!checkPassword(String(formData.get("password") ?? ""))) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(key, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
    redirect("/admin/login?e=1");
  }
  attempts.delete(key);
  await startAdminSession();
  redirect("/admin");
}

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (await isAdmin()) redirect("/admin");
  const e = (await searchParams).e;
  const configured = Boolean(process.env.ADMIN_PASSWORD);
  return (
    <div className="mx-auto max-w-sm px-6 py-20">
      <h1 className="text-2xl font-extrabold text-brand">{store.name} admin</h1>
      {!configured && (
        <p className="mt-4 rounded-xl bg-danger-soft p-3 text-sm text-danger">Set ADMIN_PASSWORD in .env.local to enable login.</p>
      )}
      <form action={login} className="mt-6 space-y-3">
        <label htmlFor="password" className="block text-sm font-bold">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-xl border border-line-strong bg-surface px-3 outline-none focus:border-brand"
        />
        {e && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {e === "wait" ? "Too many tries. Wait 5 minutes." : "Wrong password."}
          </p>
        )}
        <button className="h-12 w-full rounded-xl bg-brand font-bold text-on-brand">Log in</button>
      </form>
    </div>
  );
}
