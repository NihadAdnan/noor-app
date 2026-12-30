import type { Category, Product } from "@/db/schema";
import { Card, Checkbox, Field, btn, input, textarea } from "@/components/admin-ui";
import { ProductImage } from "@/components/product-image";
import { saveProduct } from "./actions";

export function ProductForm({
  product,
  categories,
  error,
  saved,
}: {
  product?: Product;
  categories: Category[];
  error?: string;
  saved?: boolean;
}) {
  const sizes = product?.sizes.map((s) => [s.name, s.label, s.price, s.compareAt ?? ""].join(" | ").replace(/ \| $/, "")).join("\n");
  const colors = product?.colors.map((c) => `${c.name} | ${c.hex}`).join("\n");
  return (
    <form action={saveProduct.bind(null, product?.id ?? null)} className="space-y-4">
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="rounded-xl bg-brand-soft p-3 text-sm font-semibold text-brand">
          Saved.
        </p>
      )}
      <Card title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Title" htmlFor="title">
              <input id="title" name="title" defaultValue={product?.title} required className={input} />
            </Field>
          </div>
          <Field label="Category" htmlFor="categoryId">
            <select id="categoryId" name="categoryId" defaultValue={product?.categoryId} className={input} required>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Link" htmlFor="slug" hint="Leave empty to make it from the title. Don't change it after launch.">
            <input id="slug" name="slug" defaultValue={product?.slug} placeholder="turkish-prayer-mat" className={input} />
          </Field>
          <Field label="Price (৳)" htmlFor="price" hint="Ignored when sizes have their own prices.">
            <input id="price" name="price" inputMode="numeric" defaultValue={product?.price} required className={input} />
          </Field>
          <Field label="Compare-at price (৳)" htmlFor="compareAt" hint="Only if it really sold at this price before.">
            <input id="compareAt" name="compareAt" inputMode="numeric" defaultValue={product?.compareAt ?? ""} className={input} />
          </Field>
          <Field label="Stock" htmlFor="stock">
            <input id="stock" name="stock" inputMode="numeric" defaultValue={product?.stock ?? 0} required className={input} />
          </Field>
          <div className="flex flex-wrap gap-x-6">
            <Checkbox name="active" label="Show in shop" defaultChecked={product?.active ?? true} />
            <Checkbox name="featured" label="Featured on home" defaultChecked={product?.featured} />
            <Checkbox name="isNew" label="New arrival" defaultChecked={product?.isNew} />
          </div>
        </div>
      </Card>

      <Card title="Photos">
        {product?.images.length ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {product.images.map((src) => (
              <div key={src} className="h-20 w-20 overflow-hidden rounded-lg border border-line">
                <ProductImage src={src} alt="" />
              </div>
            ))}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Upload photos" htmlFor="files" hint="JPEG, PNG or WebP, up to 4 MB each. Square photos on a plain background look best.">
            <input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple className="block w-full text-sm" />
          </Field>
          <Field label="Photo list" htmlFor="images" hint="One per line, first is the main photo. Delete a line to remove a photo. https:// links also work.">
            <textarea id="images" name="images" rows={4} defaultValue={product?.images.join("\n")} className={textarea} />
          </Field>
        </div>
      </Card>

      <Card title="Description">
        <div className="space-y-4">
          <Field label="Short summary" htmlFor="summary" hint="One line, used in search results and link previews.">
            <input id="summary" name="summary" defaultValue={product?.summary} maxLength={200} className={input} />
          </Field>
          <Field label="Description" htmlFor="description">
            <textarea id="description" name="description" rows={5} defaultValue={product?.description} className={textarea} />
          </Field>
          <Field label="Material & care / edition details" htmlFor="details">
            <textarea id="details" name="details" rows={3} defaultValue={product?.details} className={textarea} />
          </Field>
        </div>
      </Card>

      <Card title="Options">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sizes" htmlFor="sizes" hint={'One per line: Name | description | price | compare-at (optional). Example: Travel | 60 × 100 cm | 1150 | 1350'}>
            <textarea id="sizes" name="sizes" rows={4} defaultValue={sizes} className={`${textarea} font-mono text-sm`} />
          </Field>
          <Field label="Colours" htmlFor="colors" hint="One per line: Name | #hex colour. Example: Emerald | #0E5A43">
            <textarea id="colors" name="colors" rows={4} defaultValue={colors} className={`${textarea} font-mono text-sm`} />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <button className={`${btn} w-full sm:w-auto`}>{product ? "Save changes" : "Create product"}</button>
      </div>
    </form>
  );
}
