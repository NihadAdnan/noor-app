import type { Collection, Product } from "@/db/schema";
import { Card, Checkbox, Field, btn, input } from "@/components/admin-ui";
import { saveCollection } from "./actions";

const day = (d: Date | null) =>
  d ? new Date(d.getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10) : ""; // show in Bangladesh time

export function CollectionForm({
  collection,
  products,
  selected,
  error,
  saved,
}: {
  collection?: Collection;
  products: Product[];
  selected: Set<number>;
  error?: string;
  saved?: boolean;
}) {
  return (
    <form action={saveCollection.bind(null, collection?.id ?? null)} className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-[#fdeceb] p-3 text-sm font-semibold text-danger">{error}</p>}
      {saved && !error && <p role="status" className="rounded-xl bg-brand-soft p-3 text-sm font-semibold text-brand">Saved.</p>}
      <Card title="Campaign">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Headline" htmlFor="title">
              <input id="title" name="title" required defaultValue={collection?.title} className={input} placeholder="Ramadan essentials, delivered before the 1st fast" />
            </Field>
          </div>
          <Field label="Small label above the headline" htmlFor="eyebrow">
            <input id="eyebrow" name="eyebrow" defaultValue={collection?.eyebrow} className={input} placeholder="RAMADAN 1448" />
          </Field>
          <Field label="Link" htmlFor="slug" hint="Leave empty to make it from the headline.">
            <input id="slug" name="slug" defaultValue={collection?.slug} className={input} placeholder="ramadan" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="One-line description" htmlFor="subtitle">
              <input id="subtitle" name="subtitle" defaultValue={collection?.subtitle} className={input} />
            </Field>
          </div>
          <Field label="Starts" htmlFor="startsAt" hint="Empty = live now.">
            <input id="startsAt" name="startsAt" type="date" defaultValue={day(collection?.startsAt ?? null)} className={input} />
          </Field>
          <Field label="Ends" htmlFor="endsAt" hint="Empty = no end date.">
            <input id="endsAt" name="endsAt" type="date" defaultValue={day(collection?.endsAt ?? null)} className={input} />
          </Field>
          <Field label="Banner photo" htmlFor="imageFile" hint="Wide photo, at least 1200 px. Optional.">
            <input id="imageFile" name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" />
            <input type="hidden" name="image" defaultValue={collection?.image} />
          </Field>
          <div className="flex flex-wrap gap-x-6">
            <Checkbox name="active" label="Active" defaultChecked={collection?.active ?? true} />
            <Checkbox name="isHero" label="Show as home-page banner" defaultChecked={collection?.isHero} />
          </div>
        </div>
      </Card>
      <Card title={`Products (${selected.size} chosen)`}>
        <div className="grid max-h-[420px] gap-1 overflow-y-auto sm:grid-cols-2">
          {products.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                name="products"
                value={p.id}
                defaultChecked={selected.has(p.id)}
                className="h-5 w-5 accent-[#0E5A43]"
              />
              {p.title}
            </label>
          ))}
        </div>
      </Card>
      <button className={btn}>{collection ? "Save campaign" : "Create campaign"}</button>
    </form>
  );
}
