import type { Reading } from "./common";
import { parseZesa, parseZpc } from "./generation";
import { parseLake, parseReservoir, parseRiver } from "./hydrology";
import { parseWeather } from "./weather";

export type { Reading } from "./common";
export type Source = {
  id: string;
  url: string;
  intervalMinutes: number;
  parse: (raw: string) => Reading[];
};

const hydrology = "https://zambezira.org/hydrology/";

export const sources: Source[] = [
  { id: "zra-lake", url: hydrology + "lake-levels", intervalMinutes: 1440, parse: parseLake },
  { id: "zra-river", url: hydrology + "river-flows", intervalMinutes: 1440, parse: parseRiver },
  { id: "zra-reservoir", url: hydrology + "kariba-reservoir-data", intervalMinutes: 1440, parse: parseReservoir },
  { id: "zpc", url: "https://zpc.co.zw/", intervalMinutes: 60, parse: parseZpc },
  { id: "zesa", url: "https://www.zesaholdings.co.zw/", intervalMinutes: 60, parse: parseZesa },
  {
    id: "open-meteo",
    url: "https://api.open-meteo.com/v1/forecast?latitude=-17.83&longitude=31.05&current=temperature_2m,rain,cloud_cover,shortwave_radiation,wind_speed_10m&timezone=UTC",
    intervalMinutes: 60,
    parse: parseWeather,
  },
];
