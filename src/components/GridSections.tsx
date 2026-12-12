"use client";
import { useState } from "react";
import GridIcon from "./GridIcon";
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
            National estimates can’t tell you if your home has power. Check published notices for affected
            areas.
          </span>
          <a href="#notices">View notices</a>
          <button type="button" aria-label="Dismiss information" onClick={() => dismiss(true)}>
            <GridIcon name="close" size={15} />
          </button>
        </aside>
      )}
    </>
  );
}
