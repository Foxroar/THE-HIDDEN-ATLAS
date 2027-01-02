# Hidden Atlas handoff

Phase 1 started from PR #22 at `e61d585af1c9ab78427f68559e3e87be964ea4d9`. Its branch is `feature/more-curated-pins`. Codex owns the separate `feature/phase-1-architecture` review branch for this task. The authorized scope is recorded in [Figment’s consolidated handoff](https://github.com/Foxroar/FOXROAR-WORKBENCH-/issues/11#issuecomment-8100071953).

The review adds 12 sourced landmark records and keeps the 55 regional cards and existing curated records. The shared taxonomy drives admission, search, thematic filters, map silhouettes, and cluster summaries. Construction, later changes, present status, association, public access, and sources are recorded separately. The marker represents the public building or structure approximately. The new records use original factual summaries and links to official sources. No source photography is included with the new records.

Review artifacts use the exact review branch head. The branch is excluded from Vercel Git deployments for this phase. Production and subsequent milestones require Fox’s direction.

## Verification

- Run `node --test scripts/*.test.js` and `npm run build` from the project root. The published build contains the reviewed collection only. The raw catalog stays outside the runnable directory.
- For physical iPad acceptance, select Cathedrals, zoom into a group, open a landmark, save it, and reload. Confirm the selected name stays visible and the saved item returns in Notebook. Check the Saint Louis Palace exhibit and Then/Now trail in the same session.

## National Population & Map Overview pilot

Codex owns `feature/national-overview` from [#22](https://github.com/Foxroar/THE-HIDDEN-ATLAS/pull/22) at `8768e542f3a87c41842dfe233ae8b227033a78c8`. The tree matches merged #26. No overlapping active branch, working changes or stash found. Follow the [population brief](https://github.com/Foxroar/FOXROAR-WORKBENCH-/issues/11#issuecomment-8269568409) and [overview criteria](https://github.com/Foxroar/FOXROAR-WORKBENCH-/issues/11#issuecomment-8269576911) with Fox’s 12–18 addition limit. Preserve the 81 Now locations, one Then location and one event. Review only, no deployment or merge.

Checkpoint `cd760391de01da4f7fa78e6c352a4cbd561dba2c` is on GitHub. The [coverage ledger](COVERAGE.md) records the pilot, sources and gaps. The PR body identifies the final tested SHA and CI run. The runnable ZIP includes that SHA in `COMMIT.txt`. Review branch Git deployment is disabled.

Review path for Fox and Data on a physical iPad in landscape and a phone when a review build is available

1. Start at U.S. overview. Confirm 97 Now locations, tap the group containing Florida and compare its number with the exact list. Nearby states may share a group on narrow screens.
2. Tap Plant Hall, check the centered glyph and archival link, save, and use U.S. overview. Repeat with a Florida search and verify the three matches and selected dossier survive recentering.
3. Check that Alaska and Hawaii show no locations, that Then shows only the demolished wings with filters cleared, and that Notebook retains Plant Hall after reload. No deployment or physical acceptance is claimed.

## Coverage Pack B

Codex review branch `feature/coverage-pack-b` starts from merged PR #27 at `7629141eb7fe21cd04d3dd98e788d9ff241b118d`. The pilot's 99 records are the baseline. Cover the 19 outstanding states with 20–30 sourced additions and keep the national map workflow. Data owns the merge. Vercel Git deployment is disabled for this branch.

The [coverage ledger](COVERAGE.md) records 120 Now locations, one Then-only location and one searchable event. Open the lower-48 overview, try Alaska and Hawaii, and verify their locations on a physical iPad in landscape. The exact tested commit and CI artifact are in the review PR.

## Coverage Pack C

The review branch starts from merged #28 at `27b5e68aca2fc38f0a8af5f27d29e4a87f32914c`. This pack adds reviewed properties and archive citations using the existing collection and map. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.

The [coverage ledger](COVERAGE.md) records 30 additions, 150 Now locations and six linked archival photographs. On a physical touch device, compare the two Florida hotel dossiers and their archival links, then use U.S. overview to return with the search intact. The review PR records the tested commit and artifact.

## Coverage Pack D

This review starts from merged #29 at `f78acd73f4335886694228a50bcd27791a9b0767`. The starting collection has 150 Now locations, one Then-only location and one searchable event. The pack targets a second verified landmark in each single-site state and adds architectural variety within the existing dossier format. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.

The pack adds 30 locations and six photo citations. The [coverage ledger](COVERAGE.md) records the 180 Now locations. For device review, open U.S. overview, choose Expositions & fairs, and find Memorial Hall in Philadelphia. Confirm its archival link, recenter and verify the filter remains selected. The review PR records the tested commit and runnable artifact.

## Coverage Pack E

This review starts from merged #30 at `06b22d7e84d2507e29795f7b2eef617112219db4`. It targets 30 additional documented historic structures, with priority given to states that have two sites and towns far from existing points. The collection and map workflow are the baseline. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.

The pack adds 30 locations and six Library of Congress photo references. The [coverage ledger](COVERAGE.md) records 210 Now locations. For device review, open Alaska and Hawaii, then search for Worcester Union Station and check its archive reference and tower history. The PR records the exact tested commit and runnable artifact.

## Coverage Pack F

Starts from merged #31 at `c4ff1dacc75fa3f3e068aef920e2c833610ba1ac`. The review targets 30 additional standing locations, a third standalone location in Delaware, Rhode Island, South Carolina and Utah, and architecture in geographically underrepresented towns. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.

Recovery checkpoint `c465da82df64a4858f5fadc5ae4490ebc973dea0` precedes the data changes. The [coverage ledger](COVERAGE.md) records 240 Now locations and seven credited Library of Congress photo links. The original 212 records are preserved. Each new dossier lists its construction or opening, public property point and evidence for standing use. The review PR records the exact tested commit and runnable artifact.

For physical iPad review, open Expositions & fairs, select California Building and Tower, and check that the linked stereograph is dated 1914 while the building dossier marks the 1915 exposition. Return to U.S. overview and confirm the selected category remains active.

## Coverage Pack G

This review starts from merged #32 at `46dad2830a526f455ec38c469df56cd60c8e8393`. It adds independently sourced historic architecture in geographic gaps and upgrades three Pack F stewardship links. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.


Checkpoint `e8f6de2987037e343ed3e7b5c053f211e35be3b3` is on GitHub. The [coverage ledger](COVERAGE.md) records 270 Now locations across all 50 states and D.C., including four each in Alaska and Hawaii. Eight dossiers have credited Library of Congress photographs and three existing Now citations were upgraded. Existing collection identities and map code are preserved. The review PR records the exact tested SHA and runnable artifact.

For physical iPad review, choose Expositions & fairs, search for Maine State Building and open the Poland Spring pin. Check the 1893 exposition, the 1895 relocation and the c. 1906 photograph. Return to U.S. overview, open Alaska and check that Palmer Central School appears once.

## Coverage Pack H

The review starts from merged #33 at `87a0ac0a9282d4196843e8b2ccfd99260c4c9be8`. It targets 300 standing landmarks, emphasizing verified exposition architecture and geographic gaps. Figment handles the qualifying merge. Vercel Git deployment is disabled for this branch.

Checkpoint `50c5211cafd7a87a83f9273d131442217d68eba9` is on GitHub. The [coverage ledger](COVERAGE.md) records 300 Now locations, a fourth standalone landmark in each priority state and seven credited Library of Congress photographs. The review PR records the tested commit and runnable artifact.

For physical iPad review, select Expositions & fairs, search for Cunningham Hall, and open the relocated building’s dossier. Return to U.S. overview with the filter active. Clear the filter, open Then, and confirm the demolished St. Louis wings are still its only location.
