"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import network from "../../../public/gridmap/zimbabwe.json";
import { day } from "@/lib/time";
import { utilityLinks } from "@/service-areas";
import { matchesFor, regions } from "./regions";
import {
  bounded,
  coarse,
  frameFor,
  groups,
  maxZoom,
  national,
  project,
  type Band,
  type Camera,
  type Point,
  type Size,
} from "./geometry";
import styles from "./GridMap.module.css";

type Place = { name: string; lat: number; lon: number };
type Area = { name: string; point: Point };
type Box = { left: number; top: number; right: number; bottom: number };
type Drag = { pointer: number; x: number; y: number; start: Camera };

function overlaps(a: Box, b: Box) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function Labels({
  frame,
  size,
  area,
  region,
}: {
  frame: ReturnType<typeof frameFor>;
  size: Size;
  area: Area | null;
  region: string;
}) {
  const { width, height } = size;
  const full = width > 500;
  const fontSize = full ? 12 : 11;
  const used: Box[] = [
    { left: width - 36, top: 0, right: width, bottom: 52 },
    { left: 0, top: height - 42, right: 100, bottom: height },
  ];
  const selected = area && frame.screen(area.point);
  const label = area && area.name.length > 22 ? area.name.slice(0, 20) + "…" : area?.name;
  const onLeft = selected && selected[0] > width / 2;
  if (selected) {
    const extent = 16 + (label?.length ?? 0) * fontSize * 0.62;
    used.push({
      left: selected[0] - (onLeft ? extent : 14),
      top: selected[1] - 14,
      right: selected[0] + (onLeft ? 14 : extent),
      bottom: selected[1] + 14,
    });
  }
  const count = frame.scale > 1 ? network.towns.length : full ? 16 : 9;
  const displayed = region ? matchesFor(region) : network.towns.slice(0, count);
  if (region) {
    displayed.sort((a, b) => b.name.length - a.name.length);
    for (const town of displayed) {
      const [x, y] = frame.screen(town.point);
      used.push({ left: x - 6, right: x + 6, top: y - 6, bottom: y + 6 });
    }
  }
  const towns = displayed.map(({ name, point }, i) => {
    const [x, y] = frame.screen(point);
    if (x < 6 || x > width - 6 || y < 8 || y > height - 8) return null;
    const length = name.length * fontSize * 0.61;
    // Supply both sides of each town anchor so edge labels can face inward.
    const sides = name === "Mutare" || name === "Bulawayo" ? [-1, 1] : [1, -1];
    const marker = region ? (
      <path d="M0-6 6 0 0 6-6 0Z" fill="var(--green)" stroke="var(--panel)" strokeWidth="1.4" />
    ) : (
      <circle r={i < 2 ? 3.7 : 3} fill="var(--text)" stroke="var(--panel)" strokeWidth="1.5" />
    );
    const offsets = region ? [0, -16, 16, -26, 26, -36, 36, -46, 46, -56, 56, -66, 66] : [0];
    for (const shift of offsets)
      for (const side of sides) {
        const inset = region ? 7 : -2;
        const box = {
          left: x - (side === -1 ? length + 9 : -inset),
          right: x + (side === 1 ? length + 9 : -inset),
          top: y + shift - 9,
          bottom: y + shift + 9,
        };
        if (
          box.left < 2 ||
          box.right > width - 2 ||
          box.top < 0 ||
          box.bottom > height ||
          used.some((other) => overlaps(box, other))
        )
          continue;
        used.push(box);
        return (
          <g key={name} transform={`translate(${x} ${y})`}>
            {shift !== 0 && <path d={`M0 0L${side * 7} ${shift}`} stroke="var(--green)" />}
            {marker}
            <text
              x={side * (region ? 9 : 7)}
              y={4 + shift}
              textAnchor={side === 1 ? "start" : "end"}
              className={styles.label}
              fontSize={fontSize}
              fontWeight={region || i < 2 ? 700 : 535}
              style={region ? { fill: "var(--green)" } : undefined}
            >
              {name}
            </text>
          </g>
        );
      }
    return region ? (
      <g key={name} transform={`translate(${x} ${y})`}>
        {marker}
      </g>
    ) : null;
  });
  return (
    <>
      {towns}
      {selected && selected[0] > 0 && selected[0] < width && selected[1] > 0 && selected[1] < height && (
        <g transform={`translate(${selected[0]} ${selected[1]})`}>
          <circle r="14" fill="var(--accent)" fillOpacity=".18" />
          <circle r="9" fill="var(--panel)" stroke="var(--accent)" strokeWidth="2" />
          <circle r="5" fill="var(--accent)" />
          <text
            x={onLeft ? -15 : 15}
            y="4"
            fontSize={fontSize}
            fontWeight="700"
            textAnchor={onLeft ? "end" : "start"}
            className={styles.label}
            style={{ fill: "var(--accent)" }}
          >
            {label}
          </text>
        </g>
      )}
    </>
  );
}

function Atlas({ visible, area, region }: { visible: Band[]; area: Area | null; region: string }) {
  const [size, setSize] = useState<Size>({ width: 720, height: 490 });
  const [camera, setCamera] = useState(national);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const clip = useId();
  const instructions = useId();
  const frame = frameFor(camera, size);
  const zoomed = camera.zoom > 1;
  const km = frame.scale > 1.5 ? 25 : frame.scale > 0.78 ? 50 : 100;

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 100 && height > 100) setSize({ width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function zoom(factor: number) {
    setCamera((view) => bounded(view.x, view.y, view.zoom * factor));
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (!zoomed || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, start: camera };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointer) return;
    const x = state.start.x + (state.x - event.clientX) / frame.scale;
    const y = state.start.y + (state.y - event.clientY) / frame.scale;
    setCamera(bounded(x, y, state.start.zoom));
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { x, y, zoom: z } = camera;
    const step = 60 / frame.scale;
    switch (event.key) {
      case "+":
      case "=":
        zoom(Math.SQRT2);
        break;
      case "-":
        zoom(Math.SQRT1_2);
        break;
      case "Home":
      case "0":
        setCamera(national);
        break;
      case "ArrowLeft":
        setCamera(bounded(x - step, y, z));
        break;
      case "ArrowRight":
        setCamera(bounded(x + step, y, z));
        break;
      case "ArrowUp":
        setCamera(bounded(x, y - step, z));
        break;
      case "ArrowDown":
        setCamera(bounded(x, y + step, z));
        break;
      default:
        return;
    }
    event.preventDefault();
  }
  return (
    <div className={styles.atlas}>
      <div
        ref={stage}
        className={styles.stage}
        role="group"
        tabIndex={0}
        aria-label="Zimbabwe transmission map"
        aria-describedby={instructions}
        data-zoomed={zoomed}
        onKeyDown={keyboard}
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="img"
          aria-label={`Mapped power lines across Zimbabwe. North is up.${area ? " Selected area: " + area.name : ""}`}
        >
          <defs>
            <clipPath id={clip}>
              <path d={network.country} />
            </clipPath>
          </defs>
          <g transform={`translate(${frame.left} ${frame.top}) scale(${frame.scale})`}>
            <path
              d={network.country}
              fill="var(--panel)"
              stroke="var(--muted)"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={network.provinces}
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <path d={network.lake} className={styles.lake} vectorEffect="non-scaling-stroke" />
            <g clipPath={`url(#${clip})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
              {groups
                .slice()
                .reverse()
                .map(
                  ({ id, color, width, dash }) =>
                    visible.includes(id) && (
                      <path
                        d={network.lines[id]}
                        key={id}
                        stroke={color}
                        strokeWidth={width}
                        strokeDasharray={dash || undefined}
                        vectorEffect="non-scaling-stroke"
                      />
                    ),
                )}
            </g>
          </g>
          <Labels frame={frame} size={size} area={area} region={region} />
        </svg>
        <span className={styles.north} aria-hidden="true">
          N
          <svg viewBox="0 0 18 22" width="16" height="20" fill="currentColor">
            <path d="M9 1 17 21 9 16 1 21Z" />
            <path d="M9 4v10.5l5 3Z" fill="var(--panel)" />
          </svg>
        </span>
        <span className={styles.scale} aria-hidden="true">
          {km} km
          <i style={{ width: km * frame.scale }} />
        </span>
      </div>
      <div className={styles.toolbar}>
        <button type="button" aria-label="Zoom out" disabled={!zoomed} onClick={() => zoom(Math.SQRT1_2)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <path d="M2 8h12" />
          </svg>
        </button>
        <output aria-label="Map zoom">{Math.round(camera.zoom * 100)}%</output>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={camera.zoom >= maxZoom}
          onClick={() => zoom(Math.SQRT2)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <path d="M2 8h12M8 2v12" />
          </svg>
        </button>
        <button type="button" disabled={!zoomed} onClick={() => setCamera(national)}>
          Reset
        </button>
        {area && (
          <button type="button" onClick={() => setCamera(bounded(...area.point, 2))}>
            Focus area
          </button>
        )}
      </div>
      <p id={instructions} className="sr-only">
        Zoom with plus or minus, then drag or use arrow keys to pan. Home resets the map.
      </p>
    </div>
  );
}

export default function GridMap({ place }: { place?: Place | null }) {
  const [visible, setVisible] = useState<Band[]>(groups.map((group) => group.id));
  const [region, setRegion] = useState("");
  const matches = matchesFor(region);
  const area =
    place && Number.isFinite(place.lon) && Number.isFinite(place.lat)
      ? { name: place.name, point: coarse(project(place.lon, place.lat)) }
      : null;
  function toggle(group: Band) {
    setVisible((active) =>
      active.includes(group) ? active.filter((id) => id !== group) : [...active, group],
    );
  }
  return (
    <section className={styles.panel} aria-label="Zimbabwe transmission network">
      <div className={styles.heading}>
        <h2>Transmission network</h2>
        <span>Map data · {day(network.asOf)}</span>
      </div>
      <div className={styles.body}>
        <Atlas
          key={(area?.point.join(",") ?? "national") + region}
          visible={visible}
          area={area}
          region={region}
        />
        <div className={styles.sidebar}>
          {area && (
            <p className={styles.selection}>
              <i aria-hidden />
              {area.name}
            </p>
          )}
          <div className={styles.region}>
            <label>
              ZETDC service region
              <select value={region} onChange={(event) => setRegion(event.currentTarget.value)}>
                <option value="">All regions</option>
                {regions.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <p role="status">
              {region && (
                <>
                  <strong>{matches.length} matched towns</strong>
                  {matches.map((town) => town.name).join(", ")}.
                </>
              )}
            </p>
            <p>
              <a href={utilityLinks.regions}>ZETDC regions</a> guide customer enquiries. They don’t define
              electrical boundaries.
            </p>
          </div>
          <fieldset>
            <legend>Line voltage</legend>
            <div className={styles.legend}>
              {groups.map(({ id, min, max, color, width, dash }) => (
                <label key={id}>
                  <input type="checkbox" checked={visible.includes(id)} onChange={() => toggle(id)} />
                  <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden>
                    <path
                      d="M2 5h24"
                      stroke={color}
                      strokeWidth={width}
                      strokeDasharray={dash || undefined}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>
                    {min}–{max} kV
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className={styles.guide} role="status">
            {visible.length
              ? `Zoom in and drag to pan. ${region ? "Diamonds" : "Dots"} mark towns. Grey lines show provinces.`
              : "Choose a voltage range to show lines."}
          </p>
          <p className={styles.scope}>
            Routes are approximate and coverage is incomplete. A nearby line cannot tell you which homes it
            serves or whether the power is on.
          </p>
        </div>
      </div>
      <div className={styles.credits}>
        <span>
          © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> via{" "}
          <a href="https://download.geofabrik.de/africa/zimbabwe.html">Geofabrik</a>
        </span>
        <span>
          Boundaries and lake by <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        </span>
        <span>
          <a href="/gridmap/zimbabwe.json" download>
            Map data
          </a>{" "}
          · <a href={network.license}>ODbL 1.0</a>
        </span>
      </div>
    </section>
  );
}
