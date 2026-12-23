import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { store } from "@/lib/config";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(store.siteUrl),
  title: { default: `${store.name} · ${store.tagline}`, template: `%s · ${store.name}` },
  description: "Prayer mats, Qurans, tasbih, alcohol-free attar, modest wear and gifts. Cash on delivery across Bangladesh.",
  openGraph: { siteName: store.name, type: "website", locale: "en_BD" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E5A43",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
