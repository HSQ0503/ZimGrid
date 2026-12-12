export type Row = {
  source_id: string;
  snapshot_id: number;
  url: string;
  kind: string;
  entity: string;
  observed_at: string | null;
  published_at: string | null;
  collected_at: string;
  metrics: Record<string, number | string | null>;
};

export async function db<T>(path: string, payload?: unknown): Promise<T> {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const url = process.env.SUPABASE_URL;
  if (!secret || !url) throw new Error("Database is not configured");
  const response = await fetch(new URL("/rest/v1/" + path, url), {
    method: payload ? "POST" : "GET",
    headers: {
      apikey: secret,
      "Content-Type": "application/json",
      Prefer: "resolution=ignore-duplicates,return=minimal",
    },
    cache: "no-store",
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const code = await response
      .json()
      .then((data) => data.code)
      .catch(() => null);
    throw new Error(`Database ${path.split("?")[0]} failed: ${response.status} ${code ?? ""}`);
  }
  const data = await response.text();
  return JSON.parse(data || "null") as T;
}

export const latest = () => db<Row[]>("latest?order=observed_at.desc.nullslast,entity.asc");
