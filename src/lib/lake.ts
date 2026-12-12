export type Sample = { date: string; level: number };
export function recentSeries(series: Sample[]) {
  const last = series.at(-1);
  if (!last) return [];
  let first = series.length - 1;
  while (
    first > 0 &&
    Date.parse(series[first].date) - Date.parse(series[first - 1].date) === 86400000 &&
    first > series.length - 14
  )
    first--;
  return series.slice(first);
}
