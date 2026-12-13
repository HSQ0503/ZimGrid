import { Suspense } from "react";
import { io } from "next/cache";
import GridIcon from "@/components/GridIcon";
import { latest, db } from "@/server/store";
import { optional } from "@/server/grid";
import { age, day, stamp } from "@/lib/time";
import { allocation, sapp, peakHoursUrl } from "@/model/references";
import { noticeFeeds } from "@/ai/discovery";
import { cases } from "@/model/resident";
import { zesaBoard } from "@/lib/board-url";
import { utilityLinks } from "@/service-areas";
import Link from "next/link";
import styles from "./page.module.css";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/about");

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
    <div className={"panel " + styles.registry}>
      {registry.map(([id, name, schedule, description]) => {
        const row = rows?.find((r) => r.source_id === id);
        const attempt = checks?.find((s) => s.id === id)?.attempted_at;
        const unconfirmed = attempt && (!row || Date.parse(attempt) > Date.parse(row.collected_at) + 60000);
        return (
          <article key={id}>
            <div className="between">
              <h3>
                {row ? (
                  <a href={id === "open-meteo" ? "https://open-meteo.com/" : row.url}>
                    {name} <GridIcon name="external" size={14} />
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
      <PageSchema path="/about" />
      <h1>Electricity data sources and methods</h1>
      <p className={styles.lead}>
        ZimGrid tracks Zimbabwe’s electricity supply using public reports. We can show what the sources say
        and when we checked them. We can’t tell you when power will go out or return in your neighbourhood.
      </p>
      <section className="panel">
        <h2>How to read the dates</h2>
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
      <h2>Source checks</h2>
      <p>
        All times use Central Africa Time (UTC+2). If a check fails, the last successful reading keeps its
        original date. Without a valid reading, we show no data. A zero appears only when explicitly reported
        or calculated.
      </p>
      <Suspense fallback={<p>Loading source checks…</p>}>
        <Registry />
      </Suspense>
      <section id="residents" className="panel prose">
        <h2>Checking power at home</h2>
        <h3>What a local result means</h3>
        <p>
          <Link href="/residents" prefetch={false}>
            My power
          </Link>{" "}
          matches the name you select with dated maintenance and load-shedding notices. We check{" "}
          <a href={noticeFeeds.zetdc}>ZETDC</a> and <a href={zesaBoard}>ZESA</a> hourly. A cut listed for an
          area might affect only some properties. An empty list cannot rule out a fault, an unannounced
          interruption or a notice published elsewhere.
        </p>
        <p>
          We withhold a negative result if either notice check failed, is over two hours old or has unresolved
          items. A changed ZESA notice board needs review. The{" "}
          <a href={utilityLinks.app}>official ZETDC Android app</a> may have additional schedules.
        </p>
        <h3>Why the national answer can differ</h3>
        <p>
          The resident view uses five{" "}
          <a href="https://www.sapp.co.zw/monthly-reports-0">Southern African Power Pool reports</a>. For each
          coming hour, we scale the assumed demand pattern to each month’s potential peak. We add that month’s
          estimated firm imports to the latest undated ZPC generation figure. These are historical examples.
          Today’s demand and imports may be different.
        </p>
        <p>
          “Yes” means every example shows a shortfall at the same hour. “Possibly” means the examples
          disagree. “No” requires a full window without an estimated gap in any example. The dashboard shows
          the gap before imports, using the August reference alone. Neither calculation identifies which
          homes, if any, will lose power.
        </p>
        <details>
          <summary>Demand and import estimates by report</summary>
          <table className={styles.reports}>
            <caption className="sr-only">Zimbabwe estimates in megawatts, Table 1 in each report</caption>
            <thead>
              <tr>
                <th>Report</th>
                <th>Peak demand</th>
                <th>Firm imports</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((row) => (
                <tr key={row.period}>
                  <th scope="row">
                    <a href={row.url}>{row.period}</a>
                  </th>
                  <td>{row.peakMw} MW</td>
                  <td>{row.importsMw} MW</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <h3>Location and map coverage</h3>
        <p>
          Your browser downloads the same Zimbabwe place index as everyone else. Address text stays in the
          browser. We ignore house numbers. A street or suburb marker represents a general area. The{" "}
          <a href={utilityLinks.regions}>utility service regions</a> identify offices, not the wires connected
          to your property.
        </p>
        <p>
          The{" "}
          <Link href="/grid" prefetch={false}>
            transmission map
          </Link>{" "}
          and address index use{" "}
          <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> via{" "}
          <a href="https://download.geofabrik.de/africa/zimbabwe.html">Geofabrik</a>, dated 11 December 2026.
          Boundaries and Lake Kariba are from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
          Coverage is incomplete. Download the{" "}
          <a href="/places/zw.json" download>
            place index
          </a>{" "}
          and{" "}
          <a href="/gridmap/zimbabwe.json" download>
            line map
          </a>
          . <a href="/places/LICENSE.txt">Place index · ODbL 1.0</a>.
        </p>
      </section>
      <section className="panel prose">
        <h2>Estimates and limits</h2>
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
          We check <a href={noticeFeeds.zetdc}>ZETDC’s public notices</a> hourly and{" "}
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
