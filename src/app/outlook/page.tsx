import { Suspense } from "react";
import { io } from "next/cache";
import GridIcon from "@/components/GridIcon";
import { db } from "@/server/store";
import { optional } from "@/server/grid";
import { recentForecasts, type Comparison } from "@/server/forecast";
import { age, stamp, fmt, olderThan } from "@/lib/time";
import Curve from "./Curve";
import styles from "./outlook.module.css";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/outlook");

async function Outlook() {
  await io();
  const [archive, comparisons] = await Promise.all([
    optional(recentForecasts(24)),
    optional(db<Comparison[]>("comparisons?order=target_at.desc,issued_at.desc&limit=100")),
  ]);
  const forecast = archive?.[0];
  if (!archive || !forecast)
    return <p className="panel">No forecast available. Check back after the next data collection.</p>;
  const { issuedAt, inputs, hours, warnings } = forecast;
  const peak = hours.reduce((a, b) => (a.demandMw > b.demandMw ? a : b));
  const observed = comparisons?.filter((c) => c.result.basis === "observation") ?? [];
  const last = comparisons?.[0];
  return (
    <>
      <p className="dateline">
        <span>Experimental estimate</span>
        <span>
          Issued {stamp(issuedAt)} · {age(issuedAt)}
        </span>
      </p>
      {olderThan(issuedAt, 2) && (
        <p className="warning">
          This outlook is overdue for an update. The chart shows the last saved forecast.
        </p>
      )}
      <div className={styles.split}>
        <section className="panel">
          <div className="between">
            <h2>24-hour balance</h2>
            <span className="sub">Before imports</span>
          </div>
          <Curve key={issuedAt} hours={hours} />
        </section>
        <section className="panel prose">
          <h2>Estimated peak gap</h2>
          <p className={styles.peak}>
            {peak.shortfallMw === null ? "No data" : fmt(peak.shortfallMw) + " MW"}
          </p>
          <p>Before imports · {stamp(peak.targetAt)}</p>
          <p>
            The model holds domestic generation steady at the last reported value. Imports could cover part or
            all of a gap.
          </p>
          <p>
            Estimated demand follows an assumed daily pattern with{" "}
            <a href={inputs.sources[1]}>ZETDC peak times</a>, scaled to the{" "}
            <a href={inputs.sources[0]}>{inputs.period} SAPP estimate</a> of {fmt(inputs.peakMw)} MW.
          </p>
          {inputs.generation && (
            <p className="sub">
              <a href="https://zpc.co.zw/">ZPC ↗</a> · collected {stamp(inputs.generation.collectedAt)}
            </p>
          )}
          <aside className="warning">
            <GridIcon name="info" size={18} />
            <span>{warnings.join(" ")} This outlook cannot predict a local outage.</span>
          </aside>
        </section>
      </div>
      <section className="panel" id="log">
        <h2>Forecast log</h2>
        <p>
          {observed.length
            ? "Mean absolute supply error over " +
              observed.length +
              " timestamped comparisons in the latest sample was " +
              fmt(
                Math.round(observed.reduce((sum, r) => sum + r.result.absoluteErrorMw, 0) / observed.length),
              ) +
              " MW."
            : "No timestamped generation observations are available to measure accuracy yet."}
        </p>
        {last && (
          <p>
            For {stamp(last.target_at)}, the estimate issued {stamp(last.issued_at)} differed from the later{" "}
            {last.result.basis} by {fmt(last.result.absoluteErrorMw)} MW. The later figure was{" "}
            {fmt(last.result.actualMw)} MW.
          </p>
        )}
        <p className="sub">
          An undated snapshot can repeat even when output changes. Snapshot comparisons are excluded from
          accuracy scores. We have no measured hourly demand to score.
        </p>
        <details>
          <summary>Recent forecast issues ({archive.length})</summary>
          <table>
            <thead>
              <tr>
                <th>Issued</th>
                <th>Est. supply</th>
                <th>Est. peak gap</th>
              </tr>
            </thead>
            <tbody>
              {archive.map((f) => (
                <tr key={f.issuedAt}>
                  <th>{stamp(f.issuedAt)}</th>
                  <td>{f.hours[0].supplyMw === null ? "—" : fmt(f.hours[0].supplyMw) + " MW"}</td>
                  <td>
                    {f.hours[0].supplyMw === null
                      ? "—"
                      : fmt(Math.max(...f.hours.map((h) => h.shortfallMw ?? 0))) + " MW"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
    </>
  );
}
export default function OutlookPage() {
  return (
    <div className={styles.page}>
      <PageSchema path="/outlook" />
      <h1>Zimbabwe’s 24-hour electricity outlook</h1>
      <Suspense fallback={<p className="empty">Loading the forecast log…</p>}>
        <Outlook />
      </Suspense>
    </div>
  );
}
