import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin } from "lucide-react";
import Navigation from "@/components/Navigation";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://zimgrid.vercel.app"),
  twitter: { card: "summary_large_image" },
  title: { default: "ZimGrid · Zimbabwe electricity dashboard", template: "%s · ZimGrid" },
  description:
    "See Zimbabwe’s reported power generation, Lake Kariba water levels and experimental national electricity outlook. Check dates and compare official sources.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZW">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="top">
          <div className="wrap topInner">
            <Link href="/" className="brand">
              <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden>
                <rect width="40" height="40" rx="11" fill="currentColor" />
                <path d="M10 8h22L20 19h10L9 34l8-12H7L20 13H9z" fill="#09141a" />
              </svg>
              ZimGrid
            </Link>
            <Suspense>
              <Navigation />
            </Suspense>
            <span className="country">
              <MapPin size={15} aria-hidden /> Zimbabwe <b>CAT</b>
            </span>
          </div>
        </header>
        <main className="wrap" id="main">
          {children}
        </main>
        <footer className="wrap">
          <span>ZimGrid · Independent electricity data</span>
          <Link prefetch={false} href="/about">
            Sources &amp; methodology ↗
          </Link>
        </footer>
      </body>
    </html>
  );
}
