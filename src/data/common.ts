export type Reading = {
  kind: "lake" | "flow" | "generation" | "weather" | "discharge";
  entity: string;
  observedAt: string | null;
  publishedAt: string | null;
  values: Record<string, number | string | null>;
};

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function quantity(text: string, min = 0, max = Infinity) {
  check(/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text), "Missing or invalid quantity");
  const value = Number(text.replaceAll(",", ""));
  check(Number.isFinite(value) && value >= min && value <= max, "Quantity outside valid range");
  return value;
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthNumber(name: string) {
  const month = months.indexOf(name.slice(0, 3)) + 1;
  check(month, "Invalid calendar month");
  return month;
}

// Dates in ZRA tables have day precision. Keep the CAT offset so UTC conversion
// does not silently promote a reporting day into the next Zimbabwean day.
export function localDay(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  check(date.getUTCMonth() === month - 1 && date.getUTCDate() === day, "Invalid calendar day");
  return date.toISOString().slice(0, 10);
}
