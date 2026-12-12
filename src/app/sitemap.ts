import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/residents", "/grid", "/kariba", "/outlook", "/simulator", "/about"].map((path) => ({
    url: "https://zimgrid.vercel.app" + path,
  }));
}
