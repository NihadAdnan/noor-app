import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <p className="text-sm font-bold tracking-widest text-brand">404</p>
      <h1 className="mt-2 text-2xl font-extrabold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-muted">The product may have sold out or moved.</p>
      <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand px-6 font-bold text-white">
        Go to the shop
      </Link>
    </div>
  );
}
