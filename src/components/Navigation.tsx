"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChartNoAxesCombined, Database, Globe2, PanelsTopLeft, SlidersHorizontal, Waves } from "lucide-react";

const items = [
  { href: "/", label: "Overview", Icon: PanelsTopLeft },
  { href: "/outlook", label: "Outlook", Icon: ChartNoAxesCombined },
  { href: "/kariba", label: "Lake Kariba", short: "Kariba", Icon: Waves },
  { href: "/simulator", label: "Simulator", Icon: SlidersHorizontal },
  { href: "/about", label: "Data sources", short: "Data", Icon: Database },
];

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
      <Globe2 size={17} strokeWidth={1.6} aria-hidden />
      <span>
        Zimbabwe <span className="zone">{clock} CAT</span>
      </span>
    </div>
  );
}

export default function Navigation() {
  const current = usePathname();
  return (
    <header className="rail">
      <Link href="/" className="brand" aria-label="ZimGrid home">
        <svg width="28" height="28" viewBox="0 0 32 32" fill="currentColor" aria-hidden>
          <path d="M5 3.5h25L14.5 18H5l10-9H2z" />
          <path d="M27 28.5H2L17.5 14H27l-10 9h13z" />
        </svg>
        ZimGrid
      </Link>
      <nav aria-label="Main">
        {items.map(({ href, label, short, Icon }) => (
          <Link
            prefetch={false}
            key={href}
            href={href}
            aria-label={label}
            aria-current={current === href ? "page" : undefined}
          >
            <Icon size={17} strokeWidth={1.7} aria-hidden />
            <span className={short ? "wide-label" : undefined}>{label}</span>
            {short && <span className="short-label">{short}</span>}
          </Link>
        ))}
      </nav>
      <LocalTime />
    </header>
  );
}
