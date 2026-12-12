export type Point = [x: number, y: number];

// Equirectangular projection, true scale along the 19° S parallel, in approximate km.
const kmPerDegree = 111.195;
const longitudeScale = Math.cos((19 * Math.PI) / 180) * kmPerDegree;

export function project(lon: number, lat: number): Point {
  return [(lon - 25) * longitudeScale, (-15.5 - lat) * kmPerDegree];
}

export function coarse([x, y]: Point): Point {
  return [2 * Math.round(x / 2), 2 * Math.round(y / 2)];
}

export const groups = [
  { id: "high", min: 330, max: 400, dash: "", width: 2.5, color: "var(--series)" },
  { id: "middle", min: 132, max: 220, dash: "6 3", width: 1.9, color: "var(--blue)" },
  { id: "lower", min: 66, max: 110, dash: "1 3", width: 1.7, color: "var(--amber)" },
] as const;

export type Band = (typeof groups)[number]["id"];

export function bandFor(volts?: string): Band | undefined {
  if (!volts || !/^\d+$/.test(volts)) return;
  const kv = Number(volts) / 1000;
  return groups.find(({ min, max }) => kv >= min && kv <= max)?.id;
}

export type Camera = { x: number; y: number; zoom: number };
export type Size = { width: number; height: number };

export const national: Camera = { x: 435, y: 390, zoom: 1 };
export const maxZoom = 4;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function bounded(x: number, y: number, zoom: number): Camera {
  const scale = Math.max(1, Math.min(maxZoom, zoom));
  if (scale < 1.001) return national;
  return {
    x: national.x + clamp(x - national.x, 414),
    y: national.y + clamp(y - national.y, 378),
    zoom: scale,
  };
}

export function frameFor(camera: Camera, { width, height }: Size) {
  const scale = Math.min((width - 34) / 845, (height - 50) / 770) * camera.zoom;
  const left = width / 2 - camera.x * scale;
  const top = height / 2 - camera.y * scale;
  return {
    scale,
    left,
    top,
    screen: ([x, y]: readonly number[]): Point => [left + x * scale, top + y * scale],
  };
}
