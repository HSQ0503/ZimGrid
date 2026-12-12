import { serviceArea } from "@/service-areas";
import network from "../../../public/gridmap/zimbabwe.json";

export const townContacts = network.towns.flatMap((town) => {
  const contact = serviceArea(town.name);
  return contact?.basis === "town" ? [{ ...town, region: contact.region }] : [];
});

export const regions = [...new Set(townContacts.map((town) => town.region))].sort();

export function matchesFor(region: string) {
  return townContacts.filter((town) => town.region === region);
}
