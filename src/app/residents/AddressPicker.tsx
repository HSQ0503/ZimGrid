"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { findPlaces, loadPlaces, type Place, type PlaceIndex } from "@/places";
import GridIcon from "@/components/GridIcon";
import type { SelectedArea } from "@/model/resident";
import styles from "./resident.module.css";

export function context(place: Place) {
  const city = place.city && place.city !== place.name ? "near " + place.city : null;
  return [place.kind, city, place.region].filter(Boolean).join(" · ");
}

export default function AddressPicker({ choose }: { choose: (place: SelectedArea) => void }) {
  const id = useId(),
    input = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState<PlaceIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [matches, setMatches] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState("");

  function search(data: PlaceIndex) {
    const phrase = input.current?.value.trim() ?? "";
    const found = phrase.length >= 2 ? findPlaces(data, phrase) : [];
    setMatches(found);
    setActive(-1);
    setMessage(
      phrase.length >= 2 && !found.length
        ? "We couldn’t find that address. Try the suburb or nearest town."
        : "",
    );
  }

  async function prepare() {
    if (index) return;
    setFailed(false);
    try {
      const data = await loadPlaces();
      setIndex(data);
      search(data);
    } catch {
      setFailed(true);
    }
  }

  function select(place: Place) {
    if (input.current) input.current.value = "";
    const ambiguous = index?.records.some(
      ({ place: p }) =>
        p.name.toLowerCase() === place.name.toLowerCase() &&
        (p.region !== place.region || p.city !== place.city),
    );
    setOpen(false);
    setMatches([]);
    choose({ ...place, ambiguous });
  }

  function check() {
    if (!input.current?.value.trim()) {
      setMessage("Enter a street, suburb or town first.");
      input.current?.focus();
      return;
    }
    if (active >= 0 && matches[active]) {
      select(matches[active]);
      return;
    }
    setOpen(true);
    input.current?.focus();
    if (!index) {
      void prepare();
      return;
    }
    search(index);
    if (matches.length) setMessage("Choose your area below to confirm the match.");
  }

  function key(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      check();
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
      event.preventDefault();
      setOpen(true);
      const next =
        event.key === "ArrowDown"
          ? (active + 1) % matches.length
          : active <= 0
            ? matches.length - 1
            : active - 1;
      setActive(next);
      document.getElementById(id + next)?.scrollIntoView({ block: "nearest" });
    }
  }
  const expanded = open && matches.length > 0;
  return (
    <div className={styles.picker}>
      <label htmlFor={id}>Your address, suburb or town</label>
      <div className={styles.input}>
        <GridIcon name="pin" size={22} />
        <input
          id={id}
          ref={input}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-activedescendant={expanded && active >= 0 ? id + active : undefined}
          aria-controls={id + "list"}
          aria-describedby={id + "hint"}
          maxLength={220}
          placeholder="e.g. Borrowdale, Harare"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={() => {
            setOpen(true);
            void prepare();
          }}
          onKeyDown={key}
          onChange={() => {
            setOpen(true);
            if (index) search(index);
            else void prepare();
          }}
        />
        <button className={styles.primary} onClick={check}>
          Check
        </button>
      </div>
      {failed ? (
        <p className={styles.feedback} role="alert">
          Couldn’t load the place list. <button onClick={() => void prepare()}>Retry</button>
        </p>
      ) : (
        <p className={styles.feedback} role="status">
          {!index && open ? "Loading places…" : message}
        </p>
      )}
      <div
        role="listbox"
        id={id + "list"}
        className={styles.matches}
        aria-label="Matching places"
        hidden={!expanded}
      >
        {matches.map((place, i) => (
          <button
            type="button"
            role="option"
            aria-selected={active === i}
            id={id + i}
            key={i}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") setActive(i);
            }}
            onClick={() => select(place)}
          >
            <GridIcon name="pin" size={17} />
            <span>
              {place.name}
              <small>{context(place)}</small>
            </span>
          </button>
        ))}
      </div>
      <p id={id + "hint"} className={styles.private}>
        <GridIcon name="shield" size={17} />
        Your address stays on this device. We match the street or area and ignore the house number.
      </p>
    </div>
  );
}
