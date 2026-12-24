# Nationwide catalog

The visitor map, search, and Surprise me use the reviewed records in `collection.js`. The nationwide SQLite snapshot, importer, and legacy records remain available for research. The development server exposes the raw catalog only when explicitly enabled on loopback.

## What earns a pin

Review each candidate against the three public collections. Record the evidence for its original use and present condition, link exposition structures to their fair, and label structures Standing, Altered, Relocated, Rebuilt, Demolished, or Unverified. An unresolved structure needs a specific sourced question about its date, builder, or original use. Missing dates, façade details, and imported tags are insufficient. Ordinary churches and private homes require a documented collection tie. Omit all street addresses and exact coordinates for private homes from the reviewed data, including free-text claims and aliases. A private home with a documented tie can appear as a dossier without a pin. Demolished pins appear when visitors switch to the Then layer. Their dossiers are also available from linked fair records.

## Regional discovery pilot

Run `python3 scripts/scout-regions.py > candidates.csv` to rank name matches inside the snapshot’s spatial index. The three bounding boxes yield 296 research leads (90 Chicago, 93 St. Louis, 113 Kansas City). The queue contains false positives such as service stations. Candidate rows never feed a visitor endpoint.

The hand-reviewed [manifest](regional/review.json) adds 55 distinct structures to the original 14 default pins. Chicago contributes 40, St. Louis 9 and Kansas City 6 including the Linn County corridor. Each card has a public property point, stable source identifier, construction or opening evidence, and architectural use. The public build rounds pilot coordinates to four decimal places. A point identifies the property, including the centre of an identified public complex, and conveys no access permission. The build rejects malformed approvals and duplicates. The operator reviews identity before cross-referencing two inventories. Chicago and Kansas City Union Station retain separate IDs. St. Louis Union Station and its train shed count as one location in this pilot.

All 55 have evidence of identity and period. Only the two Kansas City museum/station cards make affirmative claims about later condition. The remaining 53 are marked Unverified pending a present-condition source. This pilot reviews pre-1970 fabric. A register listing, marker coordinate or an institution’s founding date cannot supply construction evidence. Private residences, withheld archaeological points, speculative identifications and later replacement buildings stay outside this manifest.

Chicago’s public landmark inventory supplies the municipal record ID, construction period, architect credit, designation and property point. Secondary historical accounts for the two Missouri corridors are linked on the cards alongside the archival record. The St. Louis Public Radio project supplied historical notes only. No coordinates were taken from its art installations. These are factual transcriptions and brief editorial summaries. The pilot does not republish source images or the underlying external tables.

- [Chicago landmark inventory](https://data.cityofchicago.org/resource/tdab-kixi.json) and [frozen inventory extract](https://github.com/liliana-ilut/chicago-landmarks/blob/e5f2511f628d532d3d0a6038b8927e8b91feded0/.ipynb_checkpoints/chicago_landmarks-checkpoint.csv)
- National Register nomination identifiers and supplemental NPS public boundary centres cross-checked with [National Register Open Data by Gobig2026, CC BY 4.0](https://github.com/Gobig2026/national-register-open-data). Pilot points are rounded and selection is editorial.
- [St. Louis Public Radio historical notes](https://github.com/stlpublicradio/dailygraphics-archive-2014/blob/a354b58428615845adbd991a01067ae024f28275/stl-250-cakes-map/cakes.csv)

The static build indexes only eligible map records by zoom. The active bounds, subject, notebook and Then selection are applied to the same IDs used for cluster counts and drill-down. Coincident locations can be selected individually from the cluster. The SVG fallback provides the same member list when Leaflet is unavailable.

## Fairs research queue

The St. Louis dossier is the first published milestone. These candidates remain research leads until their structures, present condition, and location are documented.

1. Fair Park, Dallas. Research the 1936 Texas Centennial Exposition and the Hall of State. [Dallas Historical Society](https://www.dallashistory.org/hall-of-state/)
2. San Antonio. Research HemisFair ’68 and its surviving exposition buildings. [UTSA Institute of Texan Cultures](https://texancultures.utsa.edu/history)
3. Exposition Park, Los Angeles. Identify the specific event and structures shown in this separate archival record. [Los Angeles Public Library photograph](https://tessa2.lapl.org/digital/collection/photos/id/96109/)
4. New Orleans. Research the 1984 Louisiana World Exposition and individual former structures as a separate fair. [Historic New Orleans Collection](https://hnoc.org/publishing/first-draft/stories-behind-16-lost-new-orleans-landmarks)
5. London, 1908. Keep the Franco-British Exhibition as its own research lead. [Smithsonian archival collection](https://collections.si.edu/search/detail/ead_collection%3Asova-nmah-ac-0519?print=yes)

## Refresh the snapshot

Install Python 3, GDAL's `ogr2ogr`, and Node.js 24. From the repository root:

```sh
python3 scripts/import-catalog.py --review .catalog-cache/review.csv
ATLAS_RESEARCH_CATALOG=1 npm run dev
```

Open `http://127.0.0.1:4173`. Check `/api/catalog?meta=1` for counts by source and state. Review the CSV for records that may describe the same location. The report contains source IDs and the matching reason. The snapshot is replaced atomically after the source and SQLite integrity checks pass. Commit the updated compressed snapshot on a preview branch for review.

A refresh uses current National Register and Massachusetts releases plus the pinned Library of Congress geocoding export. Use `--loc-live` to try the Library collection API or `--loc-json FILE` to supply an existing public export with known coordinates. `--reuse-cache` downloads missing inputs, and `--offline` rebuilds from cached inputs. By default, a missing source fails the import. `--allow-missing-loc` permits an explicitly labeled import when the Library source is unavailable. The importer does not run during Vercel builds or write to a production database.

## Source rules

- The National Park Service public point inventory supplies listed buildings, structures, objects, and districts in the 50 states and Washington, D.C. A district point represents an approximate area. It does not mark the district boundary. [National Register spatial data](https://www.nps.gov/orgs/1094/nrhp_spatialdata.htm)
- The Massachusetts Historical Commission inventory supplies buildings and structures, including documented demolitions. It carries recorded construction dates separately from National Register listing dates. [MassGIS historic inventory](https://www.mass.gov/info-details/massgis-data-mhc-historic-inventory)
- The Library of Congress architecture, engineering, and landscape surveys provide links to archival documentation. The published export is a subset. The importer uses original National Park Service coordinates when the Library's comparison coordinate is within 1 km and its match score is at least 80. It excludes experimental geocodes and links to the original archive items. [Library of Congress geocoding study](https://libraryofcongress.github.io/data-exploration/loc.gov%20JSON%20API/geocoding-hhh/geocoding_with_the_hhh_collection.html)
- The bulk pipeline excludes archaeological site records, entries with restricted-location indicators, and names that indicate sensitive site types. It does not attempt to recover withheld coordinates. Source coordinates are approximate throughout.
- The importer preserves stable source IDs and links. Cross-source records can share a pin when the normalized names and addresses agree, property types are compatible, and points are within 75 m. Nearby matches with weaker evidence stay separate and appear in the review report. The source ID lookup also resolves saved IDs for merged records.


## State inventory rollout

The federal baseline covers all 50 states and Washington, D.C. The `stateInventories` field at `/api/catalog?meta=1` separately reports the import status and record count of each state's supplemental inventory. A pending state still has federal coverage.

The supplemental importer supports the Massachusetts property inventory and official historical-marker datasets. Marker pins represent the sign location and may be away from the place mentioned in the inscription. Use [the National Park Service's directory of State Historic Preservation Offices](https://www.nps.gov/subjects/nationalregister/state-historic-preservation-offices.htm) to identify additional state and local inventories. Add a source only after verifying public access, jurisdiction, location fields, and a stable record identifier. The importer checks source counts and excludes sensitive and missing-marker records before publishing a new snapshot.

- [Massachusetts Historical Commission Historic Inventory](https://www.mass.gov/info-details/massgis-data-mhc-historic-inventory)
- [Texas Historical Commission official marker portal](https://xapps.thc.texas.gov/HistoricalMarkers)
- [Pennsylvania Historical and Museum Commission marker search](https://share.phmc.pa.gov/markers/)
- [Delaware Public Archives historical markers](https://archives.delaware.gov/delaware-historical-markers/)
- [North Carolina Highway Historical Marker Program](https://www.dncr.nc.gov/explore/arts-history/history/division-historical-resources/nc-highway-historical-marker-program)
- [Wisconsin Historical Society state historical markers](https://wisconsinhistory.org/connect-with-local-history-outreach/wisconsin-state-historical-markers/)

Virginia is pending. Its public highway marker service did not return a complete export during verification. [Virginia highway markers](https://www.dhr.virginia.gov/programs/highway-markers/)


## Discovery filters

Vanished buildings includes building records with a documented demolition status and curated former sites. Unusual engineering, Moved or rebuilt, and Destroyed by a fire use reviewed entries with linked evidence. Untagged records remain available in ordinary catalog search. Marker inscriptions and search keywords are not evidence of a destruction event.
