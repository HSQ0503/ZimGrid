"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import GridIcon from "@/components/GridIcon";
import { serviceAreaForPlace, utilityLinks, contactCentre } from "@/service-areas";
import type { Place } from "@/places";
import {
  assessLocation,
  national,
  periods,
  type Period,
  type Feed,
  type Report,
  type AreaNotice,
} from "@/model/resident";
import { day, stamp } from "@/lib/time";
import { zesaBoard } from "@/lib/board-url";
import AddressPicker, { context } from "./AddressPicker";
import MiniMap from "./MiniMap";
import styles from "./resident.module.css";

const FullMap = dynamic(() => import("@/components/gridmap/GridMap"), {
  loading: () => (
    <p className="empty" role="status">
      Loading the grid map…
    </p>
  ),
});
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Harare",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function windowLabel(start: string, end: string) {
  const first = day(start).slice(0, -5),
    last = day(end).slice(0, -5);
  return (
    first +
    " · " +
    time.format(new Date(start)) +
    "–" +
    (first !== last ? last + " · " : "") +
    time.format(new Date(end))
  );
}

function listed(n: AreaNotice) {
  return (
    <li key={n.id}>
      <a href={n.url}>
        {n.type === "maintenance" ? "Maintenance" : "Load shedding"} · {windowLabel(n.startsAt, n.endsAt)}{" "}
        <GridIcon name="external" size={14} />
      </a>
      <span>{n.areas.join(", ")}</span>
    </li>
  );
}

function LocalResult({
  place,
  feed,
  now,
  period,
}: {
  place: Place;
  feed: Feed | null;
  now: number;
  period: Period;
}) {
  const result = assessLocation(place, feed, now, period);
  const { status, named, possible, noticesInWindow } = result;
  const message = {
    listed: [
      "Yes, a cut is listed",
      "The notice names this area. Your home may be affected. Check the times and streets below.",
    ],
    "clear-list": [
      "No cut listed",
      noticesInWindow === 0
        ? `We found no verified power cut notices for the next ${period} hours on either public page. This result is the same for every area.`
        : `We checked ${noticesInWindow} ${noticesInWindow === 1 ? "notice" : "notices"} for the next ${period} hours. None matched ${place.name}.`,
    ],
    possible: [
      "Check the notice",
      "A notice mentions a nearby area, a neighbourhood in this town or a similar name. Check whether it covers your street.",
    ],
    unknown: [
      "We can’t confirm",
      "A notice page is out of date, unavailable or awaiting review. Check with ZETDC for local updates.",
    ],
  }[status];
  return (
    <section className={styles.answer} data-status={status} aria-live="polite">
      <h2>Is a power cut listed here?</h2>
      <p className={styles.verdict}>{message[0]}</p>
      <p>{message[1]}</p>
      {status !== "unknown" && (named.length > 0 || possible.length > 0) && (
        <ul className={styles.notices}>
          {named.map(listed)}
          {possible.map(listed)}
        </ul>
      )}
      {status === "listed" && result.incomplete && <p>Other notices may be missing.</p>}
      <p className={styles.hint}>Unannounced cuts can happen. We can’t verify power at your house.</p>
      <div className={styles.links}>
        <a href={utilityLinks.app}>
          ZETDC schedule app <GridIcon name="external" size={14} />
        </a>
        <a href={utilityLinks.notices}>
          Official notices <GridIcon name="external" size={14} />
        </a>
      </div>
    </section>
  );
}

function CountryResult({ report, period, now }: { report: Report | null; period: Period; now: number }) {
  const { status, windows } = national(report, now, period);
  const message = {
    yes: "Yes, if demand and imports follow the past patterns we checked. Extra imports could cover the gap.",
    no: "No national gap in these estimates. Local faults can still happen.",
    mixed: "Possibly. The estimates disagree about whether imports would cover demand.",
    unknown: "There’s no complete, recent estimate for this period.",
  }[status];
  return (
    <section className={styles.country}>
      <h2>Could Zimbabwe run short of power?</h2>
      <p>{message}</p>
      {windows.length > 0 && (
        <ul>
          {windows.map((w) => (
            <li key={w.start}>{windowLabel(w.start, w.end)} CAT</li>
          ))}
        </ul>
      )}
      <p className={styles.hint}>
        This estimate is the same across Zimbabwe. It is based on undated generation figures and cannot
        predict a cut at your home.
      </p>
    </section>
  );
}

function Service({ place }: { place: Place }) {
  const service = serviceAreaForPlace(place);
  return (
    <section className={styles.help}>
      <h2>Power already off?</h2>
      <p>
        Call ZETDC on <a href={"tel:" + contactCentre.phone}>{contactCentre.phone}</a> to report a fault. Call
        charges may apply.
      </p>
      {service && (
        <p>
          {service.basis === "nearby" ? "Nearby service reference" : "ZETDC service directory"} ·{" "}
          <a href={service.sourceUrl}>
            {[
              service.region + " Region",
              service.district && service.district + " District",
              service.centre ?? service.town,
            ]
              .filter(Boolean)
              .join(" · ")}
          </a>
        </p>
      )}
      <div className={styles.links}>
        <a href={utilityLinks.reportFault}>
          Report a fault <GridIcon name="external" size={13} />
        </a>
        <a href={utilityLinks.trackFault}>
          Track a fault <GridIcon name="external" size={13} />
        </a>
      </div>
    </section>
  );
}

function Sources({ feed, report }: { feed: Feed | null; report: Report | null }) {
  return (
    <details className={styles.sources}>
      <summary>How we checked</summary>
      <p>
        All times are Zimbabwe time (CAT). We match the selected place name to verified, dated notices on the
        public boards. Uncertain matches need checking. A street can cross several electricity supply areas.
      </p>
      {feed?.boards.map((b) => (
        <p key={b.id}>
          <a href={b.id === "zetdc-notices" ? utilityLinks.notices : zesaBoard}>
            {b.id === "zetdc-notices" ? "ZETDC" : "ZESA"} notices
          </a>{" "}
          · {b.checkedAt ? "Last checked " + stamp(b.checkedAt) : "No successful check"}
          {b.failed ? " · Check failed" : ""}
          {b.unresolved ? " · Review pending" : ""}
        </p>
      ))}
      {report && (
        <p>
          National estimates issued {stamp(report.issuedAt)}. ZPC’s output is undated
          {report.collectedAt ? " and was fetched " + stamp(report.collectedAt) : ""}. We test five historical
          demand and import combinations against it for the coming full hours. Actual imports and demand may
          differ.
        </p>
      )}
      <p>
        Transmission lines and service offices don’t identify your home’s electrical connection. For
        confirmation, use <a href={utilityLinks.app}>ZETDC’s own app</a> or contact the utility.
      </p>
      <Link href="/about#residents" prefetch={false}>
        Read about the sources and limits
      </Link>
    </details>
  );
}

export default function ResidentCheck({
  asOf,
  feed,
  report,
}: {
  asOf: number;
  feed: Feed | null;
  report: Report | null;
}) {
  const [place, choose] = useState<Place | null>(null);
  const [period, setPeriod] = useState<Period>(24);
  const [map, setMap] = useState(false);
  const [now, setNow] = useState(asOf);
  const [updating, start] = useTransition();
  const checked =
    feed?.boards.every((b) => b.checkedAt && !b.failed) && feed.boards.length === 2
      ? feed.boards.map((b) => b.checkedAt!).sort()[0]
      : null;
  const router = useRouter();
  const title = useRef<HTMLHeadingElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const lookup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setNow(Date.now());
    };
    const id = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  function select(value: Place | null) {
    setMap(false);
    choose(value);
    setPeriod(24);
    setNow(Date.now());
    requestAnimationFrame(() => {
      if (value) title.current?.focus({ preventScroll: true });
      else lookup.current?.querySelector("input")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  function openMap() {
    setMap(true);
    requestAnimationFrame(() => {
      mapRef.current?.scrollIntoView({ block: "start" });
      mapRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <div className={styles.page}>
      <div className={styles.layout} data-result={!!place}>
        <div className={styles.content}>
          {!place ? (
            <div ref={lookup}>
              <h1>Will I have power?</h1>
              <p className={styles.intro}>
                Check ZETDC maintenance and load shedding notices for your area and see when Zimbabwe’s
                electricity supply could be stretched.
              </p>
              <AddressPicker choose={select} />
              <p className={styles.placeCredit}>
                Places © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              </p>
            </div>
          ) : (
            <>
              <div className={styles.title}>
                <h1 ref={title} tabIndex={-1}>
                  {place.name}
                </h1>
                <button onClick={() => select(null)}>Change area</button>
              </div>
              <p className={styles.context}>{context(place)}</p>
              <div className={styles.periods} role="group" aria-label="Forecast window">
                {periods.map((p) => (
                  <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
                    Next {p}h
                  </button>
                ))}
              </div>
              <LocalResult place={place} period={period} feed={feed} now={now} />
              <CountryResult report={report} period={period} now={now} />
              <div className={styles.updated}>
                <span>
                  {checked
                    ? "Notices checked " +
                      day(checked).slice(0, -5) +
                      " · " +
                      time.format(new Date(checked)) +
                      " CAT"
                    : "Notice check incomplete"}
                </span>
                <button
                  disabled={updating}
                  onClick={() => {
                    setNow(Date.now());
                    start(() => router.refresh());
                  }}
                >
                  <GridIcon name="refresh" size={15} />
                  {updating ? "Checking…" : "Refresh"}
                </button>
              </div>
              <Sources report={report} feed={feed} />
            </>
          )}
        </div>
        <div className={styles.side}>
          <MiniMap place={place} openMap={openMap} />
          {place && <Service place={place} />}
        </div>
      </div>
      {map && (
        <div ref={mapRef} className={styles.largeMap} tabIndex={-1}>
          <div className="between">
            <h2>Zimbabwe grid map</h2>
            <button onClick={() => setMap(false)}>Close map</button>
          </div>
          <FullMap place={place} />
        </div>
      )}
      <div className={styles.foot}>
        <span>Zimbabwe · Central Africa Time</span>
        <a href={utilityLinks.contacts}>
          ZETDC contacts <GridIcon name="external" size={13} />
        </a>
        <Link prefetch={false} href="/about#residents">
          About these checks
        </Link>
      </div>
    </div>
  );
}
