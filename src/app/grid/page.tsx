import GridMap from "@/components/gridmap/GridMap";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/grid");

export default function GridPage() {
  return (
    <div className="grid-page">
      <PageSchema path="/grid" />
      <h1>Zimbabwe electricity grid map</h1>
      <p>
        Explore the transmission lines that carry electricity across Zimbabwe. Select a voltage range to show
        or hide routes.
      </p>
      <GridMap />
    </div>
  );
}
