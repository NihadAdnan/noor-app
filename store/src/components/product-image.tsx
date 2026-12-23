import { Icon, type IconName } from "./icons";

/** Shows the product's photo, or a calm placeholder until photos are uploaded. */
export function ProductImage({
  src,
  alt,
  icon = "star",
  className = "",
  priority = false,
}: {
  src?: string;
  alt: string;
  icon?: string;
  className?: string;
  priority?: boolean;
}) {
  if (src) {
    return (
      // Plain <img> so any image host works without extra config.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className={`flex h-full w-full items-center justify-center bg-photo text-[#8a7f68] ${className}`}
    >
      <Icon name={(icon as IconName) in iconSet ? (icon as IconName) : "star"} size={40} strokeWidth={1.4} />
    </div>
  );
}

const iconSet: Record<string, true> = {
  mat: true, book: true, beads: true, drop: true, shirt: true, home: true, kaaba: true, gift: true, star: true,
};
