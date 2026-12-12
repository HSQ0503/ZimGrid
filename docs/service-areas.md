# ZETDC customer service references

Checked 12 December 2026. This directory answers which ZETDC office lists a place. An office can serve many electrical circuits. A listing cannot identify the circuit connected to a house, confirm a power cut or give a restoration time.

## Sources

- ZETDC lists [five distribution regions and 18 service districts](https://www.zetdc.co.zw/?page_id=5742). Its [customer service directory](https://www.zetdc.co.zw/wp-content/uploads/2023/10/Customer-Complaint-or-Compliment-Handling-Procedure.pdf#page=6) includes service centres and named places in annexure 1, pages 6–17. The PDF upload path includes October 2023. The document gives no dependable effective date for these assignments.
- The [regional contact pages](https://www.zetdc.co.zw/?page_id=4487) point to [Harare](https://www.zetdc.co.zw/?page_id=7197), [Northern](https://www.zetdc.co.zw/?page_id=4783), [Southern](https://www.zetdc.co.zw/?page_id=4784), [Eastern](https://www.zetdc.co.zw/?page_id=4781) and [Western](https://www.zetdc.co.zw/?page_id=4782) offices. Link to the pages so callers can see the current details. The annexure contains older telephone prefixes.
- [ZESA's self-service page](https://www.zesaholdings.co.zw/Selfservice) lists **704** for faults and says carrier charges apply. Its [second-quarter 2026 bulletin](https://www.zesaholdings.co.zw/uploads/16bf5838-5ad3-489f-9a69-16d4ef69f175.pdf#page=5) gives WhatsApp **+263 715 519 387**. ZETDC also links to its [tracking portal](https://zums.zetdc.co.zw/selfservice-web/#/customerService/progressTracking) and [customer service centre map](https://www.zetdc.co.zw/?page_id=4767). No report or account lookup was submitted during verification.

## Matching

The [directory](../src/service-areas/directory.ts) is a hand-checked subset. It has 116 settlement and service-area names and 252 names scoped to nine cities or towns. The [source fixtures](../tests/fixtures/areas) preserve selected entries and retrieval times. Each result points to the relevant PDF page and the corresponding regional contact page.

| Result | Interpretation |
| --- | --- |
| `town` | A city or town has an exact directory entry. Office or district fields stay empty where several may apply. |
| `locality` | A named locality matches within a city. Hillside in Bulawayo differs from Hillside in Harare. In those two metropolitan provinces an explicit locality entry takes precedence over a nearby town label. For example, Greendale is listed under Mabvuku even when the nearest town in the gazetteer is Epworth. |
| `nearby` | A street or unmatched urban locality has a nearby settlement with a directory listing. Show the town as context only. No district or service centre is assigned. |
| No result | The name lacks a supported entry, is ambiguous, or the gazetteer lists a village or hamlet. National support links still apply. |

Matching normalises case, spacing, punctuation and the abbreviation “Mt”. It never looks up a street as a suburb or assigns a utility district from a civil province. Chivhu appears under conflicting regional entries on pages 15 and 16. Highlands has separate northern and southern entries in Harare. The lookup withholds ambiguous assignments. The calculation runs locally and requires no transmission of a search query to the utility.

## What the public record supports

The [ZETDC Android listing](https://play.google.com/store/apps/details?id=com.zetdc.outages) advertises area schedules. The listing itself gives no dated schedule records. The [public notices page](https://www.zetdc.co.zw/?page_id=4768) did not show a current local timetable on the review date. Old rotation tables cannot establish which stage or circuit applies today. No scheduled intervals, probabilities or live outage states are inferred from the directory.

National generation alone is insufficient evidence of a local interruption. For example, [Zimbabwe's parliamentary record, page 62](https://e-portal.parlzim.gov.zw/files/HAN-1794420776063.pdf#page=62) reported 325 days without load shedding attributable to insufficient power supply as of 10 November 2026, with imports supplementing domestic output. This historical statement does not rule out local faults, maintenance or later interruptions.

Run `node --import tsx --test tests/areas.test.ts` to check the reviewed samples, district consistency, ambiguous names and handling of approximate locations.
