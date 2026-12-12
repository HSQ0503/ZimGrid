import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/kariba", "/outlook", "/simulator", "/about"].map((path) => ({
    url: "https://zimgrid.vercel.app" + path,
  }));
}
