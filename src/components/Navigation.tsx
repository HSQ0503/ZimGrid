"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import GridIcon, { type IconName } from "./GridIcon";

const items = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/outlook", label: "Outlook", icon: "outlook" },
  { href: "/kariba", label: "Lake Kariba", icon: "kariba", short: "Kariba" },
  { href: "/simulator", label: "Simulator", icon: "simulator" },
  { href: "/about", label: "Data sources", icon: "data", short: "Data" },
] as const;

const reports = [
  { href: "/grid", label: "Grid map", icon: "map" },
  { href: "/#brief", label: "Daily briefing", icon: "list" },
  { href: "/#notices", label: "Public notices", icon: "bell" },
  { href: "/outlook#log", label: "Forecast log", icon: "calendar" },
] as const;

const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Harare",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function LocalTime() {
  const [clock, setClock] = useState("");
  useEffect(() => {
    const update = () => setClock(time.format(new Date()));
    update();
    const id = setInterval(update, 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="country">
      <GridIcon name="globe" size={17} />
      <span>Zimbabwe</span>
      <time>{clock} CAT</time>
    </div>
  );
}

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
  };
}

export function usePageHash() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
}

export function ThemeButton() {
  function toggle() {
    const root = document.documentElement;
    const mode = root.dataset.theme === "dark" ? "light" : "dark";
    // Paint foregrounds and surfaces together before restoring hover transitions.
    root.dataset.switchingTheme = "";
    root.dataset.theme = mode;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        delete root.dataset.switchingTheme;
      }),
    );
    try {
      localStorage.setItem("zimgrid-theme", mode);
    } catch {
      /* The tab still retains the selection. */
    }
  }
  return (
    <button className="tool" type="button" onClick={toggle}>
      <span className="light-only" title="Switch to dark theme">
        <GridIcon name="moon" size={18} />
        <span className="sr-only">Switch to dark theme</span>
      </span>
      <span className="dark-only" title="Switch to light theme">
        <GridIcon name="sun" size={18} />
        <span className="sr-only">Switch to light theme</span>
      </span>
    </button>
  );
}

type Destination = { href: string; label: string; short?: string; icon: IconName };

function DestinationLink({ item, active }: { item: Destination; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      prefetch={false}
      aria-current={active ? "page" : undefined}
    >
      <GridIcon name={item.icon} size={18} />
      <span className={item.short ? "wide-label" : undefined}>{item.label}</span>
      {item.short && <span className="short-label">{item.short}</span>}
    </Link>
  );
}

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="ZimGrid home">
      <svg width="30" height="30" viewBox="0 0 36 36" aria-hidden>
        <rect width="36" height="36" rx="9" fill="#5532db" />
        <path d="M7 7h23L19 17H8l6-5H6z" fill="#fff" />
        <path d="M29 29H6l11-10h11l-6 5h8z" fill="#c6bcff" />
      </svg>
      ZimGrid
    </Link>
  );
}

export function SiteFrame({ children, toolbar }: { children: ReactNode; toolbar: ReactNode }) {
  const current = usePathname();
  if (current === "/residents")
    return (
      <div className="simple-page">
        <header className="simple-head">
          <Brand />
          <Link href="/" prefetch={false}>
            Dashboard
          </Link>
          <ThemeButton />
        </header>
        <main id="main">{children}</main>
      </div>
    );
  return (
    <>
      <Navigation />
      <div className="workspace">
        {toolbar}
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
    </>
  );
}

function Navigation() {
  const current = usePathname();
  const hash = usePageHash();
  return (
    <header className="rail">
      <Brand />
      <nav aria-label="Main">
        {items.map((item) => (
          <DestinationLink key={item.href} item={item} active={item.href === current} />
        ))}
      </nav>
      <nav aria-label="Reports" className="reports">
        <span>Reports</span>
        {reports.map((item) => (
          <DestinationLink key={item.href} item={item} active={item.href === current + hash} />
        ))}
      </nav>
      <LocalTime />
    </header>
  );
}
