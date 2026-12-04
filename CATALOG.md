# Nationwide catalog

The app serves a versioned, read-only SQLite snapshot through `/api/catalog`. The Antique map requests only the current viewport. At wide zoom levels, the API groups nearby sites, and results are paged independently of the map. The built-in collection stays available if the snapshot or API is unavailable.

## Refresh the snapshot

Install Python 3, GDAL's `ogr2ogr`, and Node.js 24. From the repository root:

```sh
python3 scripts/import-catalog.py --review .catalog-cache/review.csv
npm run dev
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


## Public discovery scope

Public catalog search, pins, regional group counts, and area browsing include imported buildings and structures whose recorded construction year is at least 100 years old. If a recorded date is a range, its latest year must meet the cutoff. Bulk church, chapel, cathedral, bridge, and viaduct entries are excluded by name. Listing dates and historical-marker locations do not establish the age of a structure. The same reviewed U.S. and World collections are searchable from the landing page. Existing notebook bookmarks can still resolve against the full snapshot.

`/api/catalog?meta=1` reports `discoverySites` for the public imported catalog and `sites` for the archival snapshot. Source and state counts describe the archival snapshot. Because the Massachusetts inventory supplies most normalized construction dates, the public imported catalog is currently concentrated in Massachusetts.
