"use client";
import { useState } from "react";
import GridIcon from "./GridIcon";
import Link from "next/link";
import { usePageHash } from "./Navigation";
import styles from "@/app/dashboard.module.css";

const sections = [
  ["overview", "Overview"],
  ["generation", "Generation"],
  ["flows", "Water flows"],
  ["brief", "Briefing"],
  ["notices", "Notices"],
];

export default function GridSections() {
  const hash = usePageHash();
  const [dismissed, dismiss] = useState(false);
  return (
    <>
      <nav className={styles.tabs} aria-label="On this page">
        {sections.map(([id, label]) => (
          <a
            key={id}
            href={"#" + id}
            aria-current={(hash || "#overview") === "#" + id ? "location" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      {!dismissed && (
        <aside className={styles.info}>
          <GridIcon name="info" size={17} />
          <span>
            Looking for your home? Check power cut notices in your area or explore the{" "}
            <Link href="/grid" prefetch={false}>
              grid map
            </Link>
            .
          </span>
          <Link href="/residents" prefetch={false}>
            Check my area
          </Link>
          <button type="button" aria-label="Dismiss information" onClick={() => dismiss(true)}>
            <GridIcon name="close" size={15} />
          </button>
        </aside>
      )}
    </>
  );
}
