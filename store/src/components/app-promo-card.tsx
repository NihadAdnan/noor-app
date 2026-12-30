import { companionApp } from "@/lib/config";
import { getT } from "@/lib/i18n-server";
import { Icon } from "./icons";

const FEATURES = [
  { icon: "moon", text: "Prayer times and adhan alerts" },
  { icon: "kaaba", text: "Qibla compass" },
  { icon: "book", text: "Quran with audio" },
  { icon: "beads", text: "Tasbih, duas and zakat" },
] as const;

/** Home-page advert for the Noor companion app. */
export async function AppPromoCard() {
  const { t } = await getT();
  return (
    <section className="mx-4 mt-7 overflow-hidden night rounded-2xl" aria-labelledby="noor-app">
      <div className="relative p-5 sm:flex sm:items-center sm:gap-8 sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(243,213,138,0.22),transparent_45%)]"
        />
        <div className="relative flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/noor-app-icon.svg" alt="" className="h-16 w-16 flex-none rounded-[18px] shadow-lg ring-1 ring-white/15" />
          <div>
            <p className="text-xs font-bold tracking-widest text-gold">{t("FREE APP")}</p>
            <h2 id="noor-app" className="text-xl font-extrabold leading-tight sm:text-2xl">
              {t("Get Noor, your daily Islamic companion")}
            </h2>
          </div>
        </div>
        <div className="relative mt-4 flex-1 sm:mt-0">
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm text-white/90">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-2">
                <Icon name={f.icon} size={17} className="flex-none text-gold" />
                {t(f.text)}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-white/80">{t("This shop is inside the app too.")}</p>
        </div>
        <div className="relative mt-5 flex flex-col gap-1.5 sm:mt-0 sm:w-52 sm:flex-none">
          <a
            href={companionApp.downloadUrl}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-bold text-night hover:brightness-95"
          >
            {t("Download for Android")}
          </a>
          <a
            href={companionApp.webUrl}
            className="flex min-h-11 items-center justify-center text-center text-sm font-semibold text-white/90 underline"
          >
            {t("On an iPhone? Open Noor on the web")}
          </a>
        </div>
      </div>
    </section>
  );
}
