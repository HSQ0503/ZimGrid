# Resident power checks

[My power](https://zimgrid.vercel.app/residents) answers two separate questions. A local result reports an announcement. A national result describes a possible shortage. Neither is a meter reading.

## How local checks work

The [offline address index](places.md) produces candidates for a street, suburb, village or town. A resident chooses a named result. Search text, coordinates and the selection are not sent to the server. The browser downloads the same public index for every search. There is no stored home address or public household endpoint. See [service area evidence](service-areas.md) and [map limitations](gridmap.md).

The private database keeps an append-only history of successful checks of [ZETDC Important Notices](https://www.zetdc.co.zw/?page_id=4768) and [ZESA Notices](https://www.zesaholdings.co.zw/Notices). The hourly collector records the source HTML, timestamp, linked notice IDs and unresolved count. On fetch or parser failure it logs the error and leaves the previous archive intact. The attempt time is still advanced for rate limiting and freshness checks.

- ZETDC checks the public index for operational notices from the past 90 days. It rereads up to six relevant posts on each pass so amended text gets a new identity. The review count includes unread entries. Only current, validated notices have a public effect. Attachments, unclear schedules and cancellations need review. An empty listing of relevant notices says nothing about unreported outages or announcements sent on other channels.
- The ZESA board had an explicit empty state when checked on 12 December 2026. Until a real populated example can be validated, other content blocks the negative answer and needs review. A missing grid is a parse failure.
- A matching announcement must overlap the chosen time window. Endpoints are exclusive. Date comparisons use absolute instants and display in Africa/Harare. A wider match, a duplicate place name without city context or a street without town context is insufficient for an automatic local confirmation.
- A new negative answer requires two successful checks no more than two hours old, no unverified items and no current matching announcements. When a board fails, becomes stale or has unresolved entries the result can be unknown. A positive result from a complete ZETDC check can still appear if the secondary board has failed.
- A retracted listing no longer contributes to the result. Check the source document and affected areas before clearing a review flag. The app never substitutes a national shortage for a local notice.

## National sensitivity check

For each full forecast hour, keep the archived supply and hourly demand weight. Test the five paired values below. Each row is Zimbabwe’s entry in Table 1 of a Southern African Power Pool report. All values are in MW. The extracts were checked on 12 December 2026.

| Monthly report | Potential peak demand | Estimated firm imports |
| --- | ---: | ---: |
| [January 2026, p. 8](https://www.sapp.co.zw/sites/default/files/R01-SAPP%20MONTHLY%20REPORT%20JANUARY%202026.pdf#page=8) | 2,067 | 50 |
| [February 2026, p. 7](https://www.sapp.co.zw/sites/default/files/R02-SAPP%20MONTHLY%20REPORT%20FEBRUARY%202026.pdf#page=7) | 1,767 | 200 |
| [April 2026, p. 7](https://www.sapp.co.zw/sites/default/files/R04-SAPP%20MONTHLY%20REPORT%20APRIL%202026.pdf#page=7) | 1,667 | 150 |
| [May 2026, p. 6](https://www.sapp.co.zw/sites/default/files/R05-SAPP%20MONTHLY%20REPORT%20MAY%202026.pdf#page=6) | 1,667 | 150 |
| [August 2026, p. 5](https://sapp.co.zw/sites/default/files/R08-SAPP%20MONTHLY%20REPORT%20AUGUST%202026.pdf#page=5) | 1,693 | 150 |

An hour is flagged if rounded potential peak × hourly weight exceeds domestic generation plus that report’s firm imports in **every** case. Consecutive flagged hours appear as one interval. If the cases disagree and no hour is unanimously flagged, the result is uncertain. A negative national result requires complete coverage. Missing, future or stale inputs cannot produce an all-clear. Historical benchmarks are examples, including two identical pairs, not independent samples or probabilities.

New forecast records include the paired inputs. For forecasts issued before this release, the resident view applies the five published cases at read time without modifying the archived issue. The [technical outlook](model.md) continues to estimate the gap **before** imports. The resident scenarios assume imports similar to the selected reports. The actual hourly imports, total demand and ZPC observation time are unknown. The national view has no address feature. Its answer is identical for every location under the same inputs.

## What would validate a household forecast

A reliable address-level prediction needs an authorised relationship between a service point and its actual feeder, time-stamped planned and unplanned interruptions, and observed restoration data. History should be evaluated against later outcomes by location and forecast horizon before claiming accuracy. A nearby transmission line, a customer service office and a repeated undated webpage do not count as evidence of supply at a home.
