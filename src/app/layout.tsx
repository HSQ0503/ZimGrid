import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import Navigation, { ThemeButton } from "@/components/Navigation";
import GridSearch from "@/components/GridSearch";
import GridIcon from "@/components/GridIcon";
import { articles, publishable } from "@/server/news";
import { optional } from "@/server/grid";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://zimgrid.vercel.app"),
  twitter: { card: "summary_large_image" },
  title: { default: "ZimGrid · Zimbabwe electricity dashboard", template: "%s · ZimGrid" },
  description:
    "See Zimbabwe’s reported power generation, Lake Kariba water levels and experimental national electricity outlook. Check dates and compare official sources.",
};

async function Search() {
  await io();
  const records = await optional(articles());
  const notices = publishable(records ?? [], new Date().toISOString())
    .filter((r) => r.notice.source === "zetdc")
    .map(({ notice: n, source_url }) => ({
      title: n.type === "maintenance" ? "Planned maintenance" : "Load shedding",
      areas: n.areas,
      href: source_url,
    }));
  return <GridSearch notices={notices} />;
}

function Toolbar() {
  return (
    <div className="tools wrap">
      <Suspense fallback={<GridSearch notices={[]} />}>
        <Search />
      </Suspense>
      <div className="tools-right">
        <Link
          prefetch={false}
          className="tool"
          href="/about"
          title="About the data"
          aria-label="About the data"
        >
          <GridIcon name="help" size={18} />
        </Link>
        <Link
          prefetch={false}
          className="tool"
          href="/#notices"
          title="Public notices"
          aria-label="Public notices"
        >
          <GridIcon name="bell" size={18} />
        </Link>
        <ThemeButton />
      </div>
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZW" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{if(localStorage.getItem("zimgrid-theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}',
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Suspense>
          <Navigation />
        </Suspense>
        <div className="workspace">
          <Toolbar />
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
