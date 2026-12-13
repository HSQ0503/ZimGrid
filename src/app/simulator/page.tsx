import { Suspense } from "react";
import { io } from "next/cache";
import Simulator from "@/components/scenario/Simulator";
import styles from "@/components/scenario/Simulator.module.css";
import { age, stamp } from "@/lib/time";
import { sapp } from "@/model";
import { generation, optional } from "@/server/grid";
import { latest } from "@/server/store";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/simulator");

async function Calculator() {
  await io();
  const rows = await optional(latest());
  const reference = generation(rows ?? [], "zpc");
  const plants = reference?.output;
  if (
    !reference ||
    !plants ||
    !["Kariba", "Hwange", "Hwange 7&8", "IPPs"].every(
      (name) => Number.isFinite(plants[name]) && plants[name] >= 0,
    )
  ) {
    return (
      <div className={styles.empty} role="status">
        <h2>Station data unavailable</h2>
        <p>
          {rows
            ? "The simulator needs all four ZPC station readings. The latest set is incomplete."
            : "We couldn’t load the station readings. Try again in a few minutes."}
        </p>
      </div>
    );
  }
  const { collected_at: collected, url } = reference.row;
  return (
    <>
      <Simulator
        initial={{
          karibaMw: plants.Kariba,
          thermalMw: plants.Hwange + plants["Hwange 7&8"],
          importsMw: sapp.importsMw,
          ippMw: plants.IPPs,
          demandMw: sapp.peakMw,
        }}
      />
      <aside className={styles.notes} aria-label="Starting values and assumptions">
        <div>
          <h3>Generation data</h3>
          <p>
            <a href={url}>ZPC</a> gives no observation time. We fetched the figures{" "}
            <time dateTime={collected} title={stamp(collected)}>
              {age(collected)}
            </time>
            . Hwange includes units 1–8.
          </p>
        </div>
        <div>
          <h3>Demand and imports</h3>
          <p>
            The sliders start at <a href={sapp.url}>SAPP’s {sapp.period} estimates</a> for peak demand and
            firm imports.
          </p>
        </div>
        <div>
          <h3>Model limits</h3>
          <p>
            This national estimate excludes losses, reserves and local grid constraints. It cannot predict
            individual outages.
          </p>
        </div>
      </aside>
    </>
  );
}

export default function SimulatorPage() {
  return (
    <section className={styles.page}>
      <PageSchema path="/simulator" />
      <h1>Electricity grid simulator</h1>
      <p className={styles.intro}>
        Adjust generation, imports and demand to estimate Zimbabwe’s power shortfall or surplus.
      </p>
      <Suspense
        fallback={
          <p className={styles.empty} role="status">
            Loading station readings…
          </p>
        }
      >
        <Calculator />
      </Suspense>
    </section>
  );
}
