"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { companionApp } from "@/lib/config";
import { Icon } from "./icons";

/** Slim, dismissible "Get the app" bar shown above the header. */
export function AppPromoBar() {
  const [hidden, setHidden] = useState(false);
  const path = usePathname();
  // Keep checkout and payment free of distractions.
  if (hidden || path.startsWith("/checkout") || path.startsWith("/pay/")) return null;
  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2">
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            document.cookie = `${companionApp.dismissCookie}=hide; path=/; max-age=${60 * 60 * 24 * 14}; samesite=lax`;
            setHidden(true);
          }}
          className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-muted hover:bg-sand-2"
        >
          <Icon name="close" size={16} />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/noor-app-icon.svg" alt="" className="h-10 w-10 flex-none rounded-[11px]" />
        <p className="min-w-0 flex-1 text-[13px] leading-tight">
          <span className="block font-bold">Noor — prayer times, Qibla &amp; Quran</span>
          <span className="block text-muted">Free app · this shop built in</span>
        </p>
        <a
          href={companionApp.downloadUrl}
          className="flex h-9 flex-none items-center rounded-full bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark"
        >
          Get app
        </a>
      </div>
    </div>
  );
}
