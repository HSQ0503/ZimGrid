# ZimGrid

[ZimGrid](https://zimgrid.vercel.app) compares published electricity generation and Kariba water levels in Zimbabwe. Its 24-hour outlook estimates the national gap before imports. There is no suburb-level prediction.

- [My power](https://zimgrid.vercel.app/residents) checks published local notices and shows estimated national pressure separately. [Method and limits](docs/residents.md)
- [Zimbabwe grid map](https://zimgrid.vercel.app/grid) with [transmission data](docs/gridmap.md), [place search](docs/places.md) and [ZETDC service areas](docs/service-areas.md)
- [Source scope](docs/build-now.md)
- [Equations, assumptions and evaluation](docs/model.md)
- [Work that needs more data](docs/later.md)

## Development

Use Node 22 and npm. Run `npm ci`, then `npm run dev`. The source parser and model tests run offline with `npm test`. Run `npm run lint` and `npm run build` before committing.

The app reads from Supabase at request time. Without a database it shows unavailable states. Test fixtures are never presented as live values. Keep local configuration in the ignored `.env.local` and use server-only environment variables on Vercel.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project origin |
| `SUPABASE_SECRET_KEY` | Server-only database access |
| `CRON_SECRET` | Vercel Cron bearer authentication |
| `ANTHROPIC_API_KEY` | Optional for development. Used for notice extraction and briefing generation. |

Apply the SQL in `supabase/migrations` with the Supabase CLI to a dedicated project. The app needs no public table grants. Never expose any server key via a `NEXT_PUBLIC_` variable.

## Collection and operations

GitHub pushes to main deploy to Vercel. The UTC schedules are in [vercel.json](vercel.json). Each route requires `Authorization: Bearer <CRON_SECRET>`.

| Route | Work |
| --- | --- |
| `/api/collect/power` | Hourly ZPC, ZESA and Open-Meteo checks followed by a forecast and comparison against prior issues |
| `/api/collect/water` | Daily ZRA lake, flows and discharge reports |
| `/api/collect/local` | Hourly checks for local power notices from ZETDC and ZESA. Only reviewed or validated ZETDC records enter the public feed |
| `/api/collect/notices` | Daily ZRA releases. Records marked for review stay out of the public feed |

The atomic source claim prevents duplicate checks. A failed parse logs an error without writing a snapshot or readings. Inspect Vercel function logs and compare `sources.attempted_at` with the latest successful collection on the [data page](https://zimgrid.vercel.app/about). The `latest` view only includes complete snapshots. Raw HTML is private.

For a one-time import of full original responses, use `node --env-file=.env.local --import tsx scripts/import.ts manifest.json`. Each manifest entry is keyed by source ID and must supply the exact source URL as `url`, the original ISO `collectedAt` and a local file `path`. Do not use shortened test fixtures. Reimporting the same source timestamp is idempotent.

Update the SAPP monthly reference and annual Kariba allocation in `src/model/references.ts` after checking a new official report. Preserve the old forecast inputs and add evidence and tests. Review flagged notices against the linked document before changing review status. Review database storage and API usage as the archive grows. No model is run during a page view.
