import { readFile } from "node:fs/promises";
import { sources } from "../src/data";
import { save } from "../src/server/collect";

// Import only original, timestamped captures. Test fixtures never enter the database.
async function main() {
  const files: Record<string, { path: string; url: string; collectedAt: string }> = JSON.parse(
    await readFile(process.argv[2], "utf8"),
  );
  for (const source of sources) {
    const file = files[source.id];
    if (!file) continue;
    if (
      file.url !== source.url ||
      !Number.isFinite(Date.parse(file.collectedAt)) ||
      Date.parse(file.collectedAt) > Date.now()
    )
      throw new Error("Invalid provenance for " + source.id);
    console.log(await save(source, await readFile(file.path, "utf8"), file.collectedAt));
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
