import { Suspense } from "react";
import { io } from "next/cache";
import { AlertCircle } from "lucide-react";
import Simulator from "@/components/scenario/Simulator";
import styles from "@/components/scenario/Simulator.module.css";
import { age, stamp } from "@/lib/time";
import { sapp } from "@/model";
import { generation, optional } from "@/server/grid";
import { latest } from "@/server/store";

export const metadata = {
  title: "Grid simulator",
  description:
    "Adjust generation, imports and estimated demand to explore Zimbabwe’s national electricity balance.",
};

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
      <p className={styles.empty} role="status">
        <AlertCircle aria-hidden size={20} />
        No complete ZPC station data. The simulator needs all four readings to set its starting values.
      </p>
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
      <aside className={styles.notes} aria-label="Inputs and assumptions">
        <div>
          <h2>Starting values</h2>
          <p>
            <a href={url}>ZPC</a> lists generation without an observation time. We fetched it{" "}
            <time dateTime={collected} title={stamp(collected)}>
              {age(collected)}
            </time>
            . Thermal combines both Hwange entries.
          </p>
        </div>
        <div>
          <h2>What this assumes</h2>
          <p>
            Demand and imports start at <a href={sapp.url}>SAPP’s {sapp.period} estimates</a> for potential
            peak demand and firm imports. Actual flows vary. This calculation ignores grid losses, reserves
            and local transmission limits.
          </p>
        </div>
      </aside>
    </>
  );
}

export default function SimulatorPage() {
  return (
    <section className={styles.page}>
      <h1>Grid simulator</h1>
      <p className={styles.intro}>
        Adjust supply and demand to see how Zimbabwe’s power balance could change.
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
