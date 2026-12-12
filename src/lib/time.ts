const zone = "Africa/Harare";
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const hourFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const day = (iso: string) => dayFormat.format(new Date(iso));
export const stamp = (iso: string) => day(iso) + ", " + hourFormat.format(new Date(iso)) + " CAT";
export const catDate = (iso: string) => new Date(Date.parse(iso) + 7200000).toISOString().slice(0, 10);
export function age(iso: string) {
  const timestamp = /^\d{4}-\d\d-\d\d$/.test(iso) ? iso + "T00:00:00+02:00" : iso;
  const minutes = Math.floor((Date.now() - Date.parse(timestamp)) / 60000);
  if (minutes < 0) return "time unverified";
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + "m ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return Math.floor(minutes / 1440) + "d ago";
}
export const fmt = (n: number) => n.toLocaleString("en-GB");
export const olderThan = (iso: string, hours: number) => Date.now() - Date.parse(iso) > hours * 3600000;
