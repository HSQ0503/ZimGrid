import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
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
        <Suspense>
          <Navigation />
        </Suspense>
        <div className="workspace">
          <main className="wrap" id="main">
            {children}
          </main>
          <footer className="wrap">
            <span>ZimGrid · Independent electricity data</span>
            <Link prefetch={false} href="/about">
              Sources &amp; methodology
            </Link>
          </footer>
        </div>
      </body>
    </html>
  );
}
