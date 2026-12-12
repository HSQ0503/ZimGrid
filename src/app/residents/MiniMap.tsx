import Link from "next/link";
import network from "../../../public/gridmap/zimbabwe.json";
import { coarse, project } from "@/components/gridmap/geometry";
import type { Place } from "@/places";
import GridIcon from "@/components/GridIcon";
import styles from "./resident.module.css";

export default function MiniMap({ place, openMap }: { place: Place | null; openMap: () => void }) {
  const pos = place ? coarse(project(place.lon, place.lat)) : null;
  return (
    <aside className={styles.mapCard}>
      <div className={styles.mapHead}>
        <h2>{place ? "Your area" : "Zimbabwe’s grid"}</h2>
        <button type="button" onClick={openMap}>
          <GridIcon name="map" size={16} /> Open map
        </button>
      </div>
      <svg
        className={styles.preview}
        viewBox="-16 -22 925 820"
        role="img"
        aria-label={"Zimbabwe transmission lines" + (place ? ", approximate location of " + place.name : "")}
      >
        <defs>
          <clipPath id="boundary">
            <path d={network.country} />
          </clipPath>
        </defs>
        <path d={network.country} stroke="var(--tint)" fill="var(--panel)" strokeWidth="3" />
        <path d={network.provinces} stroke="var(--line)" strokeWidth="2" fill="none" />
        <path d={network.lake} fill="var(--blue)" opacity=".45" />
        <g fill="none" strokeLinejoin="round" clipPath="url(#boundary)">
          <path d={network.lines.lower} stroke="var(--tint)" strokeWidth="2.5" />
          <path d={network.lines.middle} stroke="var(--series)" strokeWidth="3" opacity=".72" />
          <path d={network.lines.high} stroke="var(--accent)" strokeWidth="4" />
        </g>
        {network.towns.slice(0, 9).map(({ point: [x, y], name }) => (
          <g key={name} transform={"translate(" + x + " " + y + ")"}>
            <circle r="7" fill="var(--text)" stroke="var(--panel)" strokeWidth="3" />
            {!place && ["Harare", "Bulawayo", "Mutare", "Kariba", "Hwange", "Masvingo"].includes(name) && (
              <text
                textAnchor={name === "Mutare" ? "end" : "start"}
                x={name === "Mutare" ? -15 : 15}
                y="7"
                fontSize="26"
                fill="var(--text)"
                stroke="var(--panel)"
                strokeWidth="8"
                paintOrder="stroke"
                fontWeight="560"
              >
                {name}
              </text>
            )}
          </g>
        ))}
        {pos && (
          <g transform={"translate(" + pos[0] + " " + pos[1] + ")"}>
            <circle r="36" fill="var(--accent)" opacity=".23" />
            <circle r="15" fill="var(--accent)" stroke="var(--panel)" strokeWidth="5" />
          </g>
        )}
      </svg>
      {place && <p className={styles.mapName}>{place.name} · Approximate area</p>}
      <small>
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> ·{" "}
        <Link href="/grid" prefetch={false}>
          Map sources
        </Link>
      </small>
    </aside>
  );
}
