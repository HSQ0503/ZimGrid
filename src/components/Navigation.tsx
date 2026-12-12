"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, LayoutGrid, SlidersHorizontal, Waves, Info } from "lucide-react";

const items = [
  { href: "/", label: "Overview", Icon: LayoutGrid },
  { href: "/kariba", label: "Kariba", Icon: Waves },
  { href: "/outlook", label: "Outlook", Icon: ChartNoAxesCombined },
  { href: "/simulator", label: "Simulator", Icon: SlidersHorizontal },
  { href: "/about", label: "Data", Icon: Info },
];

export default function Navigation() {
  const current = usePathname();
  return (
    <nav aria-label="Main">
      {items.map(({ href, label, Icon }) => (
        <Link prefetch={false} key={href} href={href} aria-current={current === href ? "page" : undefined}>
          <Icon size={16} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
