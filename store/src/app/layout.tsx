import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Plus_Jakarta_Sans } from "next/font/google";
import { LangProvider } from "@/components/lang";
import { store } from "@/lib/config";
import { getT, getTheme } from "@/lib/i18n-server";
import "./globals.css";

// The same letters as the Noor app
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const bangla = Anek_Bangla({ variable: "--font-bangla", subsets: ["bengali"] });

export async function generateMetadata(): Promise<Metadata> {
  const { t, tr, lang } = await getT();
  const name = tr(store.name);
  return {
    metadataBase: new URL(store.siteUrl),
    title: { default: `${name} · ${tr(store.tagline)}`, template: `%s · ${name}` },
    description: t("Prayer mats, Qurans, tasbih, alcohol-free attar, modest wear and gifts. Cash on delivery across Bangladesh."),
    openGraph: { siteName: name, type: "website", locale: lang === "bn" ? "bn_BD" : "en_BD" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080D22",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [{ lang }, theme] = await Promise.all([getT(), getTheme()]);
  return (
    <html lang={lang} data-theme={theme} className={`${jakarta.variable} ${bangla.variable} antialiased`}>
      <body className="min-h-dvh">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
