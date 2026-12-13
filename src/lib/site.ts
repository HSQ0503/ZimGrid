import type { Metadata } from "next";

export const origin = "https://www.zimgrid.app";
export const siteName = "ZimGrid";

// Keep public URLs and share text independent of changing readings and private searches.
export const pages = {
  "/": {
    title: "Zimbabwe electricity dashboard and power outlook",
    description:
      "Compare ZPC and ZESA power generation figures, check Lake Kariba water levels and see Zimbabwe’s estimated electricity demand for the next 24 hours.",
    headline: "Zimbabwe’s electricity grid",
    caption: "Power generation · Demand · Lake Kariba",
  },
  "/residents": {
    title: "Power cuts and load shedding notices in Zimbabwe",
    description:
      "Check ZETDC maintenance and load shedding notices for your suburb or town in Zimbabwe. Your address stays on your device. Unannounced cuts can still happen.",
    headline: "Power cut notices",
    caption: "Check your suburb or town in Zimbabwe",
  },
  "/grid": {
    title: "Zimbabwe electricity transmission map",
    description:
      "Explore Zimbabwe’s mapped transmission lines by voltage and find towns listed in ZETDC service regions. The map cannot show whether a home has power.",
    headline: "Grid map of Zimbabwe",
    caption: "Transmission lines · ZETDC service regions",
  },
  "/kariba": {
    title: "Lake Kariba water levels and hydropower outlook",
    description:
      "Track Lake Kariba’s water level, usable storage and distance above the minimum operating level. Compare dry, central and wet scenarios for hydropower.",
    headline: "Lake Kariba water levels",
    caption: "Reservoir storage · Hydropower scenarios",
  },
  "/outlook": {
    title: "Zimbabwe’s 24-hour electricity forecast",
    description:
      "See hourly estimates of electricity demand in Zimbabwe and the gap before imports if reported generation stays steady. Explore previous forecasts and their limits.",
    headline: "24-hour power outlook",
    caption: "Zimbabwe’s estimated demand and supply",
  },
  "/simulator": {
    title: "Zimbabwe electricity supply and demand simulator",
    description:
      "Adjust Kariba and Hwange generation, independent power, imports and demand to see how Zimbabwe’s estimated electricity shortfall or surplus changes.",
    headline: "Power supply simulator",
    caption: "Explore Zimbabwe’s electricity balance",
  },
  "/about": {
    title: "Zimbabwe electricity data sources and methodology",
    description:
      "See when ZimGrid last checked ZPC, ZESA and ZRA reports. Learn how we estimate electricity demand, model Lake Kariba and match local power cut notices.",
    headline: "Behind the numbers",
    caption: "Data sources · Forecasts · Limitations",
  },
};

export type PagePath = keyof typeof pages;

export function pageMetadata(path: PagePath): Metadata {
  const { title, description } = pages[path];
  const url = origin + path;
  const fullTitle = path === "/" ? `${siteName} · ${title}` : `${title} · ${siteName}`;
  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_ZW",
      siteName,
      url,
      title: fullTitle,
      description,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}
