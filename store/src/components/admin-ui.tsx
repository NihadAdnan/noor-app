import type { OrderStatus } from "@/db/schema";

export const input =
  "h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-[15px] outline-none focus:border-brand";
export const textarea = "w-full rounded-lg border border-line-strong bg-surface p-3 text-[15px] outline-none focus:border-brand";
export const btn = "inline-flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-dark";
export const btnGhost =
  "inline-flex h-11 items-center justify-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-bold hover:bg-sand-2";

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Card({ title, children, actions }: { title?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-extrabold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const statusStyle: Record<string, string> = {
  placed: "bg-gold text-night",
  confirmed: "bg-[#cce3fd] text-[#123a66]",
  packed: "bg-[#e4deff] text-[#3a2a7a]",
  shipped: "bg-brand-soft text-brand",
  delivered: "bg-brand text-on-brand",
  cancelled: "bg-sand-2 text-ink",
  returned: "bg-[#f9bebe] text-[#6b1010]",
};

export function StatusBadge({ status }: { status: OrderStatus | string }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold capitalize ${statusStyle[status] ?? "bg-sand-2"}`}>
      {status}
    </span>
  );
}

export function Checkbox({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 accent-brand" />
      {label}
    </label>
  );
}
