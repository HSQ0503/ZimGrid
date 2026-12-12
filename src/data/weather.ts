import { check, type Reading } from "./common";

export function parseWeather(raw: string): Reading[] {
  const data = JSON.parse(raw);
  check(data?.utc_offset_seconds === 0 && Math.abs(data.latitude + 17.83) < 0.25 &&
    Math.abs(data.longitude - 31.05) < 0.25, "Expected Harare weather in UTC");
  const { current, current_units: units } = data;
  check(units?.time === "iso8601" && units.interval === "seconds" &&
    typeof current?.time === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(current.time),
    "Missing weather validity time");
  const observedAt = current.time + ":00Z";
  check(new Date(observedAt).toISOString().slice(0, 16) === current.time, "Invalid weather time");

  function metric(key: string, unit: string, min = 0, max = Infinity): number {
    const value = current[key];
    check(units[key] === unit && Number.isFinite(value) && value >= min && value <= max,
      "Missing or invalid Open-Meteo field " + key);
    return value;
  }

  // The timestamp is the model's valid time. No station observation is implied.
  return [{
    kind: "weather", entity: "Harare", observedAt, publishedAt: null,
    values: {
      temperatureC: metric("temperature_2m", "°C", -90, 60),
      rainMm: metric("rain", "mm"),
      cloudPct: metric("cloud_cover", "%", 0, 100),
      radiationWm2: metric("shortwave_radiation", "W/m²"),
      windKmh: metric("wind_speed_10m", "km/h"),
      intervalSeconds: metric("interval", "seconds", 1),
    },
  }];
}
