import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { endAdminSession, requireAdmin } from "@/lib/admin-auth";
import { store } from "@/lib/config";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

async function logout() {
  "use server";
  await endAdminSession();
  redirect("/admin/login");
}

const nav = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/collections", label: "Campaigns" },
  { href: "/admin/coupons", label: "Coupons" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh bg-sand">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <Link href="/admin" className="font-extrabold text-brand">
            {store.name} admin
          </Link>
          <nav aria-label="Admin" className="no-scrollbar order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="flex-none rounded-lg px-3 py-2 text-sm font-semibold hover:bg-sand-2">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" className="text-sm font-semibold text-brand">
              View shop
            </Link>
            <form action={logout}>
              <button className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-sand-2">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
