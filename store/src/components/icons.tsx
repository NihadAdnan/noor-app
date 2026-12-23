import type { SVGProps } from "react";

const paths = {
  menu: "M4 7h16M4 12h16M4 17h16",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  bag: "M6 7h12l-1 13H7L6 7zM9 7a3 3 0 0 1 6 0",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  orders: "M6 4h12v16H6zM9 8h6M9 12h6M9 16h3",
  truck: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 19.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z",
  wallet: "M3 6h18v13H3zM3 10h18M16 15h2",
  returns: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3",
  lock: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
  chat: "M4 5h16v11H8l-4 4z",
  share: "M12 15V3M7 8l5-5 5 5M5 13v7h14v-7",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z",
  chevron: "M9 5l7 7-7 7",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  filter: "M4 6h16M7 12h10M10 18h4",
  // category icons
  mat: "M5 3h14v18H5zM9 7h6l-3 4zM8 17h8",
  book: "M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM19 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z",
  beads: "M12 4a2 2 0 1 0 0 .01M6.5 7a2 2 0 1 0 0 .01M17.5 7a2 2 0 1 0 0 .01M5 13a2 2 0 1 0 0 .01M19 13a2 2 0 1 0 0 .01M12 16v5",
  drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  shirt: "M8 4l4 2 4-2 4 4-3 3v9H7v-9L4 8z",
  kaaba: "M4 8l8-4 8 4v12H4zM4 11h16",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
