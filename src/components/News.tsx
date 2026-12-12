import Link from "next/link";
import { age, day, stamp } from "@/lib/time";
import { type Article, publishable, articleAge, type Briefing } from "@/server/news";
import styles from "./News.module.css";

export default function News({ items, brief }: { items: Article[] | null; brief: Briefing | null }) {
  const published = publishable(items ?? [], new Date().toISOString()).slice(0, 4);
  return (
    <>
      {brief ? (
        <section id="brief" className={"panel " + styles.brief} aria-labelledby="brief-title">
          <div className="between">
            <h2 id="brief-title">Daily briefing</h2>
            <span className={styles.tag}>AI summary</span>
          </div>
          <p>{brief.summary}</p>
          <div className="between sub">
            <span title={stamp(brief.issued_at)}>Generated {age(brief.issued_at)}</span>
            <span>
              <Link prefetch={false} href="/outlook">
                Estimates
              </Link>{" "}
              ·{" "}
              <Link prefetch={false} href="/kariba">
                Lake data
              </Link>
            </span>
          </div>
        </section>
      ) : (
        <section id="brief" className={"panel " + styles.brief}>
          <h2>Daily briefing</h2>
          <p>No summary is available for the latest readings.</p>
        </section>
      )}
      <section id="notices" className={"panel " + styles.notices}>
        <h2>Public notices</h2>
        {!published.length && (
          <p className="sub">
            {items
              ? "No verified notices to display. Local interruptions may still occur."
              : "Notice data unavailable."}
          </p>
        )}
        {published.map(({ id, source_url, notice: n, collected_at }) => (
          <article key={id}>
            <h3>
              {n.type === "water_allocation"
                ? "Kariba water allocation"
                : n.type === "maintenance"
                  ? "Planned maintenance"
                  : "Load shedding"}
            </h3>
            {n.type === "water_allocation" ? (
              <p>
                Zambia and Zimbabwe share an allocation of {n.allocationBcm} billion m³ for {n.allocationYear}
                .
              </p>
            ) : (
              <p>
                {n.areas.join(", ")}
                {n.startsAt && n.endsAt && " · " + stamp(n.startsAt) + " to " + stamp(n.endsAt)}
              </p>
            )}
            <p className="sub">
              AI summary · <a href={source_url}>{n.source.toUpperCase()} ↗</a> ·{" "}
              {n.publishedAt ? day(n.publishedAt) : "Date unknown"} ·{" "}
              {articleAge({ id, source_url, notice: n, collected_at })}
            </p>
          </article>
        ))}
        <a className={styles.link} href="https://www.zetdc.co.zw/?page_id=4768">
          Check ZETDC notices ↗
        </a>
      </section>
    </>
  );
}
