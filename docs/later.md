# Later — blocked on hardware, partners, users or money

None of this is in scope for the website yet. Each item lists what unblocks it. What we can build today is in [build-now.md](build-now.md).

## Needs hardware

| Item | Blocked on |
|---|---|
| Mains-detection sensors (50 → 250 → 1,000 → 5,000) | Buying or sourcing certified devices (nLine or commercial), SIM connectivity, people in Zimbabwe to install them, about $4.7k for a 50-device, 6-month pilot |
| IoT ingestion gateway (MQTT/HTTPS) | Pointless until devices exist |
| Own certified hardware | An electrical engineer and certification. No homemade mains circuits. |

## Needs a partner or permission

| Item | Blocked on |
|---|---|
| Solar inverter feeds (Victron VRM, SOLARMAN, Deye, Growatt) | A solar installer willing to share, each customer's consent, vendor API access |
| Hourly national demand and unmet demand | ZETDC data-sharing agreement |
| Neighbourhood outage history, planned vs fault | ZETDC |
| Timestamped generation history, maintenance plans | ZPC / ZESA |
| Hourly imports and exports | SAPP or ZETDC |
| Engineering digital twin (V3) | ZETDC network data |
| WhatsApp bot and alerts | WhatsApp Business API approval |
| Model validation, credibility | University of Zimbabwe EE department |

## Needs users

| Item | Blocked on |
|---|---|
| Community power on/off reports | The form is quick to build; it is worthless until enough people in one suburb use it. Build it when there is a launch plan for Harare. |
| Live community map | Reports or sensors per suburb |
| Push notifications before outages | Local forecasts existing |

## Needs data that the items above produce

| Item | Blocked on |
|---|---|
| Suburb outage probability (model 6) | Months of verified local on/off history |
| Restoration-time forecast (model 7) | Outage events with start, end and cause |
| Measured demand model (model 5) | Two years of hourly demand |
| Thermal availability model (model 2) | A long enough archive of our own ZPC readings, which starts when the collector does |
| Public accuracy dashboard for local forecasts | Local forecasts and ground truth |
| Developer API | Forecasts worth selling |

## Needs legal or funding work

- Cyber and Data Protection Act review before collecting household-level data
- Grants or sponsorship for the sensor pilot

## Public but parked

- NASA Black Marble night lights as an outage cross-check. The data is free, but it is noisy (cloud, private solar) and proves nothing without ground truth to compare against.

## What to start now even though it pays off later

- Run the collectors from day one. The archive of ZPC readings is the training data for the thermal model.
- Log every forecast with its issue time.
- Send the ZETDC, ZRA and installer outreach emails. They cost nothing and have the longest lead time.
