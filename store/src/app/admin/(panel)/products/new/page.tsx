import Link from "next/link";
import { getCategories } from "@/lib/catalog";
import { ProductForm } from "../product-form";
import { requireAdmin } from "@/lib/admin-auth";

export default async function NewProduct({ searchParams }: PageProps<"/admin/products/new">) {
  await requireAdmin();
  const e = (await searchParams).e;
  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm font-semibold text-brand">← Products</Link>
      <h1 className="text-2xl font-extrabold">Add product</h1>
      <ProductForm categories={await getCategories()} error={typeof e === "string" ? e : undefined} />
    </div>
  );
}
