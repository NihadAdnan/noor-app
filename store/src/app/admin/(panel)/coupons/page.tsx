import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { Card, Field, btn, btnGhost, input } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/admin-auth";
import { taka } from "@/lib/format";

const { coupons } = schema;

async function createCoupon(formData: FormData) {
  "use server";
  await requireAdmin();
  const code = String(formData.get("code") ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const kind = formData.get("kind") === "flat" ? "flat" : "percent";
  const value = Number(formData.get("value"));
  const minSubtotal = Number(formData.get("minSubtotal") || 0);
  const fail = (m: string) => redirect(`/admin/coupons?e=${encodeURIComponent(m)}`);
  if (code.length < 3) fail("Code needs at least 3 letters or numbers.");
  if (!Number.isInteger(value) || value <= 0 || (kind === "percent" && value > 90)) fail("Enter a whole-number discount (max 90%).");
  if (!Number.isInteger(minSubtotal) || minSubtotal < 0) fail("Minimum order must be a whole number.");
  if (await db.select().from(coupons).where(eq(coupons.code, code)).then((r) => r[0])) fail(`${code} already exists.`);
  await db.insert(coupons).values({ code, kind, value, minSubtotal });
  revalidatePath("/admin/coupons");
}

async function toggleCoupon(id: number, active: boolean) {
  "use server";
  await requireAdmin();
  await db.update(coupons).set({ active }).where(eq(coupons.id, id));
  revalidatePath("/admin/coupons");
}

export default async function CouponsAdmin({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdmin();
  const e = (await searchParams).e;
  const rows = await db.select().from(coupons).orderBy(desc(coupons.id));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Coupons</h1>
      <Card title="New coupon">
        <form action={createCoupon} className="grid gap-4 sm:grid-cols-4 sm:items-end">
          <Field label="Code" htmlFor="code">
            <input id="code" name="code" required className={`${input} uppercase`} placeholder="EID15" />
          </Field>
          <Field label="Type" htmlFor="kind">
            <select id="kind" name="kind" className={input}>
              <option value="percent">Percent off</option>
              <option value="flat">Taka off</option>
            </select>
          </Field>
          <Field label="Amount" htmlFor="value">
            <input id="value" name="value" inputMode="numeric" required className={input} placeholder="15" />
          </Field>
          <Field label="Minimum order (৳)" htmlFor="minSubtotal">
            <input id="minSubtotal" name="minSubtotal" inputMode="numeric" className={input} placeholder="0" />
          </Field>
          <button className={`${btn} sm:col-span-4 sm:w-fit`}>Create coupon</button>
        </form>
        {typeof e === "string" && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{e}</p>}
      </Card>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 p-4">
            <span>
              <span className="font-mono font-bold">{c.code}</span>
              <span className="block text-xs text-muted">
                {c.kind === "percent" ? `${c.value}% off` : `${taka(c.value)} off`}
                {c.minSubtotal > 0 && ` · orders over ${taka(c.minSubtotal)}`} · used {c.usedCount}×
              </span>
            </span>
            <form action={toggleCoupon.bind(null, c.id, !c.active)}>
              <button className={c.active ? btnGhost : btn}>{c.active ? "Turn off" : "Turn on"}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
