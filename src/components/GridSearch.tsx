"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import GridIcon, { type IconName } from "@/components/GridIcon";
import styles from "./GridSearch.module.css";

type Notice = { title: string; areas: string[]; href: string };
type Entry = { title: string; href: string; icon: IconName; keywords?: string; areas?: string[] };

const shortcuts: Entry[] = [
  { title: "Overview", href: "/", icon: "overview", keywords: "dashboard national grid" },
  {
    title: "My power",
    href: "/residents",
    icon: "home",
    keywords: "home power cut address check area local residents",
  },
  { title: "Zimbabwe grid map", href: "/grid", icon: "map", keywords: "transmission lines region" },
  {
    title: "National outlook",
    href: "/outlook",
    icon: "outlook",
    keywords: "forecast supply demand gap estimates",
  },
  {
    title: "Lake Kariba",
    href: "/kariba",
    icon: "kariba",
    keywords: "reservoir dam level storage water allocation ZRA",
  },
  { title: "Grid simulator", href: "/simulator", icon: "simulator", keywords: "scenarios imports demand" },
  { title: "Public notices", href: "/#notices", icon: "bell", keywords: "ZETDC maintenance load shedding" },
  { title: "Data sources", href: "/about", icon: "data", keywords: "about methodology" },
];

const sections: Entry[] = [
  {
    title: "Generation by station",
    href: "/#generation",
    icon: "overview",
    keywords: "domestic power ZPC ZESA",
  },
  { title: "Kariba South", href: "/#generation", icon: "kariba", keywords: "station hydro" },
  { title: "Hwange 1–6", href: "/#generation", icon: "thermal", keywords: "thermal power station" },
  { title: "Hwange 7 & 8", href: "/#generation", icon: "thermal", keywords: "thermal power station" },
  { title: "Independent producers", href: "/#generation", icon: "independent", keywords: "IPPs" },
  {
    title: "Water flows",
    href: "/#flows",
    icon: "kariba",
    keywords: "Victoria Falls gauge turbine discharge spill ZRA",
  },
  { title: "Daily briefing", href: "/#brief", icon: "overview", keywords: "AI summary" },
  { title: "Forecast log", href: "/outlook#log", icon: "outlook", keywords: "accuracy history" },
];

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function matches(text: string, notices: Notice[]) {
  if (!text.trim()) return null;
  const terms = normalize(text).split(" ");
  if (!terms[0]) return [];
  const items: Entry[] = notices.map((notice) => ({ ...notice, icon: "bell", keywords: "ZETDC notice" }));
  return [...shortcuts, ...sections, ...items].filter(({ title, keywords, areas }) => {
    const index = normalize([title, keywords, ...(areas ?? [])].join(" "));
    return terms.every((word) => index.includes(word));
  });
}

export default function GridSearch({ notices }: { notices: Notice[] }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<Entry[] | null>(null);
  const [active, setActive] = useState(0);
  const entries = results ?? shortcuts;

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
      const modified = event.ctrlKey || event.metaKey;
      if (modified ? event.key.toLowerCase() !== "k" : event.key !== "/") return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest("input,textarea,select,[role=textbox]"))
      )
        return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      trigger.current?.click();
    }
    function leavePage() {
      if (!dialog.current?.open) return;
      if (input.current) input.current.value = "";
      dialog.current.close();
    }
    window.addEventListener("keydown", shortcut);
    window.addEventListener("pagehide", leavePage);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("pagehide", leavePage);
    };
  }, []);

  function open() {
    reset();
    if (document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
    dialog.current?.showModal();
    input.current?.focus({ preventScroll: true });
  }

  function reset() {
    if (input.current) input.current.value = "";
    setResults(null);
    setActive(0);
    list.current?.scrollTo(0, 0);
  }

  function dismiss() {
    reset();
    dialog.current?.close();
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !entries.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      document.getElementById(id + "-" + active)?.click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (active + step + entries.length) % entries.length;
      setActive(next);
      document.getElementById(id + "-" + next)?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={styles.trigger}
        aria-label="Search ZimGrid"
        aria-haspopup="dialog"
        aria-keyshortcuts="/ Control+k Meta+k"
        onClick={open}
      >
        <GridIcon name="search" size={16} />
        <span>Search</span>
        <kbd aria-hidden="true">/</kbd>
      </button>
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-label="Search ZimGrid"
        onCancel={reset}
        onClick={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      >
        <div className={styles.bar}>
          <GridIcon name="search" size={18} />
          <input
            ref={input}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={id}
            aria-label="Search pages, stations and notice areas"
            aria-describedby={id + "-hint"}
            aria-activedescendant={entries.length ? id + "-" + active : undefined}
            placeholder="Pages, stations or areas"
            onKeyDown={navigate}
            onChange={(event) => {
              // Keep the text in this input alone. Only matched destinations enter state.
              setResults(matches(event.currentTarget.value, notices));
              setActive(0);
              list.current?.scrollTo(0, 0);
            }}
          />
          <button type="button" aria-label="Close search" onClick={dismiss}>
            <GridIcon name="close" size={16} />
          </button>
        </div>
        <p className={styles.count} role="status">
          {!results
            ? "Quick links"
            : !entries.length
              ? "No matching pages, stations or notices"
              : entries.length + (entries.length === 1 ? " result" : " results")}
        </p>
        <div className={styles.list} ref={list} role="listbox" aria-label="Search results" id={id}>
          {entries.map((entry, i) => (
            <a
              key={entry.href + i}
              role="option"
              tabIndex={-1}
              id={id + "-" + i}
              href={entry.href}
              aria-selected={i === active}
              onClick={dismiss}
              onPointerMove={(event) => {
                if (event.pointerType === "mouse") setActive(i);
              }}
            >
              <GridIcon name={entry.icon} size={17} />
              <span>
                {entry.title}
                {entry.areas?.length ? <small>{entry.areas.join(", ")}</small> : null}
              </span>
              {entry.href.startsWith("https://") && <GridIcon name="external" size={14} />}
            </a>
          ))}
        </div>
        <p id={id + "-hint"} className={styles.hint}>
          Area matches come from public notices. Home power status is unavailable.
        </p>
      </dialog>
    </>
  );
}
