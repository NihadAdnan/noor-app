"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { companionApp } from "@/lib/config";
import { Icon } from "./icons";
import { useT } from "./lang";

/** Slim, dismissible "Get the app" bar shown above the header. */
export function AppPromoBar() {
  const [hidden, setHidden] = useState(false);
  const path = usePathname();
  const { t } = useT();
  // Keep checkout and payment free of distractions.
  if (hidden || path.startsWith("/checkout") || path.startsWith("/pay/")) return null;
  return (
    <aside aria-label="Noor" className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-1.5 py-2 sm:gap-3 sm:px-3">
        <button
          type="button"
          aria-label={t("Close")}
          onClick={() => {
            document.cookie = `${companionApp.dismissCookie}=hide; path=/; max-age=${60 * 60 * 24 * 14}; samesite=lax`;
            setHidden(true);
          }}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-muted hover:bg-sand-2"
        >
          <Icon name="close" size={16} />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/noor-app-icon.svg" alt="" className="h-10 w-10 flex-none rounded-[11px]" />
        <p className="min-w-0 flex-1 text-[13px] leading-tight">
          <span className="block font-bold">{t("Noor: prayer times, Qibla and Quran")}</span>
          <span className="hidden text-muted sm:block">{t("Free app, with this shop inside")}</span>
        </p>
        <a
          href={companionApp.downloadUrl}
          className="flex h-11 flex-none items-center rounded-full bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-dark"
        >
          {t("Get app")}
        </a>
      </div>
    </aside>
  );
}
