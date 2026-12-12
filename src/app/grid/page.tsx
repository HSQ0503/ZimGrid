import GridMap from "@/components/gridmap/GridMap";

export const metadata = {
  title: "Zimbabwe grid map",
  description:
    "Explore Zimbabwe’s mapped electricity transmission lines and see how to check local power cut notices.",
};

export default function GridPage() {
  return (
    <div className="grid-page">
      <h1>Zimbabwe grid map</h1>
      <p>
        Explore the transmission lines that carry electricity across Zimbabwe. Select a voltage range to show
        or hide routes.
      </p>
      <GridMap />
    </div>
  );
}
