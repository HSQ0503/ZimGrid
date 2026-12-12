import { Suspense } from "react";
import { io } from "next/cache";
import { optional } from "@/server/grid";
import { localBoards, publishable } from "@/server/news";
import { recentForecasts } from "@/server/forecast";
import { scenarioReport, type AreaNotice } from "@/model/resident";
import ResidentCheck from "./ResidentCheck";

export const metadata = {
  title: "My power · Check for planned cuts",
  description:
    "Search a Zimbabwean address or suburb on your device. See if a planned power cut is listed and when national supply may be stretched.",
};

async function CurrentCheck() {
  await io();
  const [records, forecasts] = await Promise.all([optional(localBoards()), optional(recentForecasts(1))]);
  const now = new Date().getTime();
  const notices: AreaNotice[] = publishable(records?.entries ?? [], new Date(now).toISOString()).flatMap(
    ({ id, notice: n, source_url }) => {
      if (
        n.source !== "zetdc" ||
        !n.startsAt ||
        !n.endsAt ||
        !(n.type === "maintenance" || n.type === "load_shedding")
      )
        return [];
      return [{ id, type: n.type, areas: n.areas, startsAt: n.startsAt, endsAt: n.endsAt, url: source_url }];
    },
  );
  return (
    <ResidentCheck
      asOf={now}
      feed={records ? { boards: records.boards, notices } : null}
      report={forecasts?.[0] ? scenarioReport(forecasts[0]) : null}
    />
  );
}

export default function Residents() {
  return (
    <Suspense
      fallback={
        <div className="wrap">
          <h1>Will I have power?</h1>
          <p className="empty" role="status">
            Checking the latest notices…
          </p>
        </div>
      }
    >
      <CurrentCheck />
    </Suspense>
  );
}
