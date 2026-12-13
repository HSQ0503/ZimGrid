import { origin, pages, siteName, type PagePath } from "@/lib/site";

export default function PageSchema({ path }: { path: PagePath }) {
  const { title, description } = pages[path];
  const website = {
    "@type": "WebSite",
    "@id": origin + "/#website",
    url: origin + "/",
    name: siteName,
    inLanguage: "en-ZW",
  };
  const page = {
    "@type": path === "/about" ? "AboutPage" : "WebPage",
    url: origin + path,
    name: title,
    description,
    inLanguage: website.inLanguage,
    isPartOf: { "@id": website["@id"] },
    spatialCoverage: { "@type": "Country", name: "Zimbabwe" },
  };
  const schema = { "@context": "https://schema.org", "@graph": [website, page] };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
    />
  );
}
