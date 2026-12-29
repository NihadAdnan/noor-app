import Link from "next/link";
import { listProducts } from "@/lib/catalog";
import { CollectionForm } from "../collection-form";
import { requireAdmin } from "@/lib/admin-auth";

export default async function NewCollection({ searchParams }: PageProps<"/admin/collections/new">) {
  await requireAdmin();
  const e = (await searchParams).e;
  return (
    <div className="space-y-4">
      <Link href="/admin/collections" className="text-sm font-semibold text-brand">← Campaigns</Link>
      <h1 className="text-2xl font-extrabold">New campaign</h1>
      <CollectionForm products={await listProducts({})} selected={new Set()} error={typeof e === "string" ? e : undefined} />
    </div>
  );
}
