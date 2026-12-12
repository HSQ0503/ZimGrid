import { Suspense } from "react";
import { io } from "next/cache";
import { Activity, ArrowUpRight, Clock3, BookOpen } from "lucide-react";
import { latest, db } from "@/server/store";
import { optional } from "@/server/grid";
import { age, day, stamp } from "@/lib/time";
import { allocation, sapp, peakHoursUrl } from "@/model/references";
import { noticeFeeds } from "@/ai/discovery";
import styles from "./page.module.css";

export const metadata = {
  title: "About the data",
  description: "How ZimGrid collects, dates and compares electricity and reservoir data in Zimbabwe.",
};

const registry = [
  [
    "zpc",
    "Zimbabwe Power Company",
    "Hourly",
    "Station output in MW. The page gives no observation time. The fetch time only tells you when we saw the numbers.",
  ],
  [
    "zesa",
    "ZESA Holdings",
    "Hourly",
    "A second generation breakdown. ZESA combines both Hwange groups and shows an update time. It can be months old.",
  ],
  [
    "zra-lake",
    "ZRA · Lake Kariba",
    "Daily",
    "Elevation and usable storage come from the weekly lake table. We use the daily rows, including last year’s comparison. Storage percentages sometimes differ in precision from the reservoir table.",
  ],
  [
    "zra-river",
    "ZRA · Zambezi River",
    "Daily",
    "River flow at Chavuma, Ngonye and Victoria Falls. Conflicting entries for the same gauge and day are omitted. Victoria Falls is upstream of Kariba.",
  ],
  [
    "zra-reservoir",
    "ZRA · Reservoir operations",
    "Daily",
    "Water through turbines and spillways for both countries. Days with incomplete discharge data are skipped.",
  ],
  [
    "open-meteo",
    "Open-Meteo · Harare",
    "Hourly",
    "Modelled temperature, rain, cloud cover, wind and solar radiation for Harare. The timestamp refers to when the weather estimate applies.",
  ],
] as const;

async function Registry() {
  await io();
  const [rows, checks] = await Promise.all([
    optional(latest()),
    optional(db<{ id: string; attempted_at: string }[]>("sources?select=id,attempted_at")),
  ]);
  return (
    <div className={styles.registry}>
      {registry.map(([id, name, schedule, description]) => {
        const row = rows?.find((r) => r.source_id === id);
        const attempt = checks?.find((s) => s.id === id)?.attempted_at;
        const unconfirmed = attempt && (!row || Date.parse(attempt) > Date.parse(row.collected_at) + 60000);
        return (
          <article className="panel" key={id}>
            <div className="between">
              <h3>
                {row ? (
                  <a href={id === "open-meteo" ? "https://open-meteo.com/" : row.url}>
                    {name} <ArrowUpRight size={15} />
                  </a>
                ) : (
                  name
                )}
              </h3>
              <span className="unit">{schedule}</span>
            </div>
            <p>{description}</p>
            {row ? (
              <div className={styles.times}>
                <span>
                  {id === "open-meteo" ? "Valid at" : "Observed"}{" "}
                  <b>
                    {row.observed_at
                      ? id === "open-meteo"
                        ? stamp(row.observed_at)
                        : day(row.observed_at)
                      : "Unknown"}
                  </b>
                </span>
                <span>
                  Published <b>{row.published_at ? stamp(row.published_at) : "Unknown"}</b>
                </span>
                <span>
                  Collected <b>{stamp(row.collected_at)}</b>
                </span>
                <span>
                  Snapshot #{row.snapshot_id} <b>{age(row.collected_at)}</b>
                </span>
              </div>
            ) : (
              <p className="amber">No saved reading available.</p>
            )}
            {unconfirmed && <p className="amber">No new reading from the check at {stamp(attempt)}.</p>}
          </article>
        );
      })}
    </div>
  );
}

export default function About() {
  return (
    <div className={styles.page}>
      <h1>About the data</h1>
      <p className={styles.lead}>
        ZimGrid tracks Zimbabwe’s electricity supply using public reports. We can show what the sources say
        and when we checked them. We can’t tell you when power will go out or return in your neighbourhood.
      </p>
      <section className="panel">
        <h2>
          <Clock3 size={20} className="mint" /> How to read the dates
        </h2>
        <div className={styles.dates}>
          <div>
            <h3>Observed</h3>
            <p>
              When a reading was taken. ZRA reports by calendar day. We never infer a time from when a page
              loaded.
            </p>
          </div>
          <div>
            <h3>Published</h3>
            <p>When the provider says it updated its report. A dated report may describe older conditions.</p>
          </div>
          <div>
            <h3>Collected</h3>
            <p>
              When ZimGrid saved a copy. A recent check of an undated page can still return an old number.
            </p>
          </div>
        </div>
      </section>
      <h2>
        <Activity className="blue" size={20} /> Source checks
      </h2>
      <p>
        All times use Central Africa Time (UTC+2). If a check fails, the last successful reading keeps its
        original date. Without a valid reading, we show no data. A zero appears only when explicitly reported
        or calculated.
      </p>
      <Suspense fallback={<p>Loading source checks…</p>}>
        <Registry />
      </Suspense>
      <section className="panel prose">
        <h2>
          <BookOpen className="mint" size={20} /> Estimates and limits
        </h2>
        <h3>Power generation and demand</h3>
        <p>
          We add station figures within each report and show disagreements. Domestic generation excludes
          imports. IPPs are independent power producers. Station output and supply gaps are in megawatts (MW).
        </p>
        <p>
          The national outlook assumes the latest ZPC figure holds for 24 hours. Estimated hourly demand
          follows a daily pattern based on <a href={peakHoursUrl}>ZETDC’s peak periods</a> and the{" "}
          <a href={sapp.url}>{sapp.period} Southern African Power Pool report</a>. This reference is updated
          manually. The gap is the extra supply needed before imports. Reserves, losses and local network
          limits can change the outcome.
        </p>
        <p>
          We save forecasts before comparing them with later reports. Repeated undated numbers say little
          about real conditions. Only generation with an observation time counts towards measured accuracy. We
          have no public hourly demand measurements to validate that part of the estimate.
        </p>
        <h3>Water and generation</h3>
        <p>
          The <a href={allocation.url}>Zambezi River Authority allocation</a> is an annual water budget for
          both power stations. We model the balance of inflow, evaporation and releases, then estimate power
          from turbine flow and the effective height of the water. The dry and wet scenarios repeat earlier
          annual inflow patterns. They have no assigned probabilities.
        </p>
        <h3>Notices and AI</h3>
        <p>
          We check <a href={noticeFeeds.zetdc}>ZETDC’s public notices</a> and{" "}
          <a href={noticeFeeds.zra}>ZRA releases</a> daily. Claude extracts relevant fields and writes short
          summaries from saved figures. We hold uncertain notices for review and reject invalid output. Always
          check the original notice. A missing notice does not establish that supply is available.
        </p>
        <p>
          <a href="https://github.com/HSQ0503/ZimGrid/blob/main/docs/model.md">
            Model equations, evidence and validation ↗
          </a>
        </p>
      </section>
    </div>
  );
}
