const {test} = require('node:test');
const assert = require('node:assert/strict');
const {reviewedCard} = require('../regional/cards');
const manifest = require('../regional/review.json');
const {buildIndex,visibleGroups} = require('../regional/index');
const {sites, mapSites, searchSites, randomSites} = require('../collection');

test('the three-region pilot publishes only documented property cards', () => {
  const pilot = sites.filter(s => s.tier === 'Location card');
  assert.deepEqual(pilot.map(s => s.id), manifest.map(s => s.id));
  assert.equal(new Set(pilot.map(s => s.id)).size, pilot.length);
  assert.ok(pilot.length >= 50 && pilot.length <= 100);
  for (const region of ['St. Louis', 'Chicago', 'Kansas City'])
    assert.ok(searchSites(region).some(s => s.region === region));
  assert.ok(pilot.every(s => s.then.sources.length && s.now.sources.length && randomSites.includes(s)));
});
test('an old listing, marker point, private home or sensitive location cannot admit a card', () => {
  for (const changes of [{year:'1974', listed:'1900'}, {dateBasis:'listing'}, {year:''},
    {markerOnly:true}, {sensitive:true}, {privateHome:true}, {ordinaryChurch:true}, {approved:false},
    {locationBasis:'nearby marker'}, {point:[null,null]}, {sources:[]}])
    assert.equal(reviewedCard({...manifest[0], ...changes}), null);
  assert.equal(reviewedCard({...manifest[0], privateAddress:'discard'}).privateAddress, undefined);
});
test('counts, overlap, filtered members and empty bounds agree at every zoom', () => {
  const candidates = mapSites(sites, false);
  const index = buildIndex([...candidates, ...mapSites(sites,true)]);
  const chicago = candidates.filter(s => s.region === 'Chicago');
  for (const zoom of [2,4,6,10,14,18]) {
    const test = s => s.lat < 41.89;
    const groups = visibleGroups(index,chicago,zoom,test);
    assert.deepEqual(groups.flat().map(s=>s.id).sort(),chicago.filter(test).map(s=>s.id).sort());
    assert.deepEqual(visibleGroups(index,chicago,zoom,()=>false),[]);
  }
  const twins = ['one','two'].map(id => ({id, lat:40,lng:-90}));
  assert.deepEqual(visibleGroups(buildIndex(twins),twins,18,()=>true),[twins]);
  const stations = searchSites('Union Station');
  assert.ok(stations.some(s=>s.region === 'Chicago') && stations.some(s=>s.region === 'Kansas City'));
});

test('All landmarks have stable identity, sourced origins and consistent taxonomy', () => {
  const {types, typeFor, icon} = require('../architecture');
  const records = require('../regional/national.json');
  const landmarks = sites.filter(site => site.tier === 'Landmark');
  assert.deepEqual(landmarks.map(s => s.id), records.map(s => s.id));
  const original = ['national-cathedral', 'st-john-divine', 'st-louis-cathedral', 'general-post-office',
    'hamilton-custom-house', 'foley-courthouse', 'space-needle', 'sf-palace', 'hoover-dam',
    'golden-gate', 'brooklyn-bridge', 'los-angeles-union-station'];
  for (const id of original) assert.ok(landmarks.some(s => s.id === 'landmark-' + id));
  assert.equal(new Set(landmarks.map(s => s.lat + ',' + s.lng)).size, landmarks.length);
  const identities = new Set();
  for (const site of landmarks) {
    const key = site.place + '|' + site.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    assert.ok(!identities.has(key), 'Duplicate structure ' + site.name);
    identities.add(key);
  }
  assert.equal(new Set(sites.map(s => s.id)).size, sites.length);
  assert.equal(new Set(sites.map(s => s.name + ',' + s.place)).size, sites.length);
  assert.deepEqual([...new Set(landmarks.map(s => s.region))].sort(), ['East', 'Midwest', 'South', 'West']);
  for (const site of landmarks) {
    assert.ok(site.then.sources.length && site.now.sources.length && site.locationSource && site.statusAsOf);
    assert.ok(searchSites('', 'type-' + typeFor(site)).includes(site));
    assert.ok(site.reason && site.evidenceRights && site.access);
    assert.ok(mapSites(sites, site.status === 'Demolished').includes(site));
    assert.ok(!mapSites(sites, site.status !== 'Demolished').includes(site));
  }
  const coreForms = ['cathedral', 'federal', 'capitol', 'fair', 'station', 'engineering', 'fort', 'earthwork'];
  assert.equal(new Set(coreForms.map(architectureType => icon({architectureType}))).size, coreForms.length);
  assert.equal(typeFor(sites.find(site => site.tier === 'Location card' && site.civicUse === 'courthouse')), 'courthouse');
  assert.ok(Object.hasOwn(types, 'museum'));
  const cathedral = landmarks.find(site => site.id === 'landmark-national-cathedral');
  assert.deepEqual(cathedral.construction, {start: 1907, completion: 1990});
  const raw = records[0];
  for (const invalid of [{ordinaryChurch:true}, {sensitive:true}, {markerOnly:true},
    {locationBasis:'nearby marker'}, {year:'1974', construction:{start:1974}, listed:'1900'},
    {thenSources:[]}, {nowSources:[]}, {locationSource:[]}, {evidenceRights:''}, {reason:''},
    {archival:[['Bad source','javascript:alert(1)']]}, {status:'Relocated', alteration:''}]) assert.equal(reviewedCard({...raw,...invalid}), null);
  assert.equal(reviewedCard({...raw,status:undefined}).status, 'Unverified');
  assert.equal(searchSites('Hoover Dam','type-federal').length,1);
});

test('national groups retain every filtered member exactly once across viewport sizes', () => {
  const {stateGroups, spacedGroups} = require('../regional/index');
  const now = mapSites(sites, false);
  const then = mapSites(sites, true);
  const saved = new Set(['landmark-lee-new-haven', 'landmark-castillo-san-marcos', 'stlouis']);
  const bookmarked = mapSites(searchSites('', null, saved), false);
  assert.equal(bookmarked.length, 2);
  assert.deepEqual(then.map(s => s.id), ['stl-palace-wings']);
  assert.ok(!now.some(s => s.id === 'stlouis' || s.id === 'stl-palace-wings'));
  for (const candidates of [now, then, bookmarked, [], mapSites(searchSites('', 'type-federal'), false)]) {
    for (const width of [320, 390, 1180]) {
      const project = group => {
        const middle = values => (Math.min(...values) + Math.max(...values)) / 2;
        return {x: middle(group.map(s => s.lng)) * width / 60, y: middle(group.map(s => s.lat)) * width / 48};
      };
      const states = stateGroups(candidates);
      const groups = spacedGroups(states, project);
      assert.deepEqual(groups.flat().map(s => s.id).sort(), candidates.map(s => s.id).sort());
      for (const state of states) assert.ok(groups.some(group => state.every(site => group.includes(site))));
      const points = groups.map(project);
      for (const [i, point] of points.entries()) {
        for (const other of points.slice(i + 1))
          assert.ok(Math.abs(point.x - other.x) >= 46 || Math.abs(point.y - other.y) >= 46);
      }
    }
  }
});

test('pilot aliases, fair reconstruction, location sources and image credits survive publication', () => {
  const {stateOf} = require('../regional/index');
  const florida = mapSites(searchSites('Florida'), false);
  assert.deepEqual(florida.map(s => s.id).sort(),
    ['landmark-castillo-san-marcos', 'landmark-key-west-custom-house', 'landmark-st-augustine-alcazar',
      'landmark-st-augustine-ponce-de-leon', 'landmark-tampa-bay-hotel']);
  assert.ok(florida.every(site => stateOf(site) === 'Florida'));
  assert.deepEqual(searchSites('Fort Marion', 'type-fort'), [florida.find(s => s.architectureType === 'fort')]);
  const [hotel] = searchSites('Henry B. Plant Museum');
  assert.match(hotel.archival[0][1], /loc.gov\/item\/2016800887/);
  assert.match(hotel.evidenceRights, /no known restrictions/);
  const [fair] = searchSites('Tennessee Centennial', 'exposition');
  assert.equal(fair.status, 'Rebuilt');
  assert.match(fair.alteration, /1931/);
  assert.equal(searchSites('Royal Poinciana Hotel').length, 0);
  assert.equal(mapSites(searchSites('Louisiana Purchase Exposition'), false).length, 0);
});

test('the state ledger matches the reviewed layers and counts the border site once', () => {
  const {stateOf} = require('../regional/index');
  const ledger = require('node:fs').readFileSync(require.resolve('../COVERAGE.md'), 'utf8');
  const rows = [...ledger.matchAll(/^\| ([^|]+) \| [^|]+ \| (\d+) \| (\d+) \| (\d+) \|$/gm)];
  const areas = new Set(rows.map(row => row[1]));
  assert.equal(areas.size, 52); // 50 states, DC, shared Hoover Dam row
  const now = mapSites(sites, false);
  const then = mapSites(sites, true);
  assert.ok([...now, ...then].every(site => areas.has(stateOf(site))));
  const start = now.findIndex(site => site.id === 'landmark-seaford-old-post-office');
  assert.equal(start, 270);
  const pack = now.slice(start);
  for (const [, area, current, added, lost] of rows) {
    const matches = site => stateOf(site) === area;
    assert.equal(now.filter(matches).length, Number(current), area);
    assert.equal(then.filter(matches).length, Number(lost), area);
    assert.equal(pack.filter(matches).length, Number(added), area);
    if (!['D.C.', 'Nevada–Arizona'].includes(area)) assert.ok(Number(current) >= 4, area);
  }
  assert.equal(pack.length, 30);
  assert.equal(rows.filter(row => +row[3] > 0).length, 26);
  const previousCounts = Object.groupBy(now.slice(0, start), stateOf);
  for (const area of ['Delaware', 'Indiana', 'Maryland', 'Nebraska', 'Tennessee']) {
    assert.equal(previousCounts[area].length, 3, area);
    assert.ok(pack.some(site => stateOf(site) === area), area);
  }
  assert.ok(pack.every(site => site.tier === 'Landmark' && site.locationBasis === 'public property point'));
});

test('state shortcuts and the contiguous overview share the filtered collection', () => {
  const {inOverviewArea} = require('../regional/index');
  const eligible = mapSites(sites, false);
  const alaska = eligible.filter(site => inOverviewArea(site, 'Alaska'));
  const hawaii = eligible.filter(site => inOverviewArea(site, 'Hawaii'));
  const contiguous = eligible.filter(site => inOverviewArea(site));
  assert.ok(alaska.some(site => site.id === 'landmark-ketchikan-federal'));
  assert.ok(hawaii.some(site => site.id === 'landmark-iolani-palace'));
  assert.equal(new Set([...alaska, ...hawaii, ...contiguous]).size, eligible.length);
  assert.equal(alaska.length + hawaii.length + contiguous.length, eligible.length);
  assert.deepEqual([sites.length, eligible.length, contiguous.length, alaska.length, hawaii.length], [302, 300, 292, 4, 4]);
  const filtered = mapSites(searchSites('Iolani'), false);
  assert.deepEqual(filtered.filter(site => inOverviewArea(site, 'Hawaii')), filtered);
  assert.equal(filtered.filter(site => inOverviewArea(site)).length, 0);
  assert.equal(mapSites(sites, true).filter(site => inOverviewArea(site, 'Alaska')).length, 0);
});

test('the St. Augustine hotel dossiers resolve to distinct sites and dated archival items', () => {
  const {stateOf} = require('../regional/index');
  const [ponce] = searchSites('Flagler College');
  const [alcazar] = searchSites('Lightner Museum');
  assert.ok(ponce && alcazar);
  assert.notEqual(ponce.id, alcazar.id);
  assert.ok(ponce.lat > alcazar.lat);
  for (const [site, item] of [[ponce, '2016807226'], [alcazar, '2016800951']]) {
    assert.equal(site.year, '1888');
    assert.equal(stateOf(site), 'Florida');
    assert.ok(mapSites([site], false).includes(site));
    assert.equal(site.archival[0][1], 'https://www.loc.gov/item/' + item + '/');
  }
});

test('Memorial Hall is the Philadelphia Centennial Exhibition building and remains a Now location', () => {
  const [hall] = searchSites('Philadelphia Centennial Exhibition', 'exposition');
  assert.ok(hall);
  assert.equal(hall.id, 'landmark-philadelphia-memorial-hall');
  assert.equal(hall.year, '1876');
  assert.ok(mapSites([hall], false).includes(hall));
  assert.equal(mapSites([hall], true).length, 0);
  assert.match(hall.archival[0][1], /loc\.gov\/.*2016800221/);
});

test('new island and Alaska sites remain in their state views and Worcester keeps its original date', () => {
  const {inOverviewArea} = require('../regional/index');
  for (const [id, area] of [['landmark-fairbanks-lacey-street-theatre', 'Alaska'], ['landmark-wailuku-iao-theater', 'Hawaii']]) {
    const site = mapSites(sites, false).find(record => record.id === id);
    assert.ok(site && inOverviewArea(site, area) && !inOverviewArea(site));
  }
  const [station] = searchSites('Worcester Union Station', 'type-station');
  assert.equal(station.id, 'landmark-worcester-union-station');
  assert.equal(station.year, '1911');
  assert.match(station.alteration, /2000/);
  assert.match(station.archival[0][1], /loc\.gov\/.*2016810386/);
});


test('Pack F separates historical construction, standing use, archival items and fair events', () => {
  const pack = mapSites(sites, false).slice(210, 240);
  for (const site of pack) {
    const completion = site.construction.completion;
    assert.ok(completion >= 1870 && completion <= 1939, site.id);
    assert.ok(site.then.sources.some(([, url]) => site.now.sources.every(([, current]) => current !== url)), site.id);
    assert.ok(site.now.sources.length && site.locationSource[1].startsWith('https://'), site.id);
    assert.ok(!site.visualExhibit && !site.fairId, site.id);
  }
  const pictures = pack.flatMap(s => (s.archival ?? []).map(([credit, url]) => ({site: s, credit, url})));
  assert.equal(pictures.length, 7);
  assert.equal(new Set(pictures.map(p => p.url)).size, pictures.length);
  for (const {site, credit, url} of pictures) {
    assert.match(url, /^https:\/\/www\.loc\.gov\/(?:pictures\/)?item\/[^/]+\/$/);
    assert.match(credit, /\b(?:19|20)\d\d\b.*Library of Congress/);
    assert.match(site.evidenceRights, /linked only.*No image reproduced/);
  }
  const fairSurvivors = pack.filter(s => s.architectureType === 'fair');
  assert.deepEqual(fairSurvivors.map(s => s.id), [
    'landmark-san-diego-california-building', 'landmark-queens-new-york-city-building', 'landmark-dallas-hall-of-state'
  ]);
  const [sanDiego, queens, dallas] = fairSurvivors;
  assert.equal(sanDiego.year, '1915');
  assert.match(sanDiego.archival[0][0], /1914.*Keystone View/);
  assert.match(queens.alteration, /surviving 1939 pavilion.*1964/);
  assert.match(dallas.association, /1936 Texas Centennial/);
  assert.ok(mapSites(fairSurvivors, true).length === 0);
  const [marquette] = searchSites('St. Peter Cathedral', 'type-cathedral');
  assert.equal(marquette.status, 'Rebuilt');
  assert.deepEqual(marquette.construction, {start: 1936, completion: 1938});
  assert.deepEqual(mapSites(sites, true).map(s => s.id), ['stl-palace-wings']);
  assert.deepEqual(sites.filter(s => s.kind === 'fair').map(s => s.id), ['stlouis']);
});


test('Pack G exposes standing fair venues and distinguishes relocation from reuse', () => {
  const pack = mapSites(sites, false).slice(240, 270);
  assert.equal(pack.length, 30);
  assert.equal(new Set(pack.map(site => `${site.lat},${site.lng}`)).size, pack.length);
  for (const site of pack) {
    assert.ok(site.construction.completion >= 1870 && site.construction.completion <= 1939, site.id);
    assert.ok(site.then.sources.length && site.now.sources.length && site.locationSource[1].startsWith('https://'), site.id);
    assert.ok(!site.visualExhibit && !site.fairId, site.id);
  }
  assert.equal(pack.filter(site => site.archival?.length).length, 8);
  const [maine] = searchSites('Maine State Building', 'exposition');
  assert.equal(maine.id, 'landmark-poland-spring-maine-state-building');
  assert.equal(maine.status, 'Relocated');
  assert.match(maine.alteration, /1895/);
  assert.match(maine.archival[0][0], /1906.*Detroit Publishing/);
  const [palmer] = searchSites('1936 Matanuska Valley Fair', 'exposition');
  assert.equal(palmer.id, 'landmark-palmer-central-school');
  assert.match(palmer.association, /reused the school/);
  assert.ok(pack.includes(maine) && pack.includes(palmer));
  assert.ok(!mapSites(sites, true).some(site => pack.includes(site)));
});


test('Pack H separates standing exposition buildings from reused halls, relocations and the Then layer', () => {
  const pack = mapSites(sites, false).slice(270);
  assert.equal(pack.length, 30);
  for (const site of pack) {
    assert.ok(site.construction.completion >= 1870 && site.construction.completion <= 1939, site.id);
    assert.ok(site.then.sources.length && site.now.sources.length && site.locationSource[1].startsWith('https://'), site.id);
    assert.ok(!site.visualExhibit && !site.fairId, site.id);
  }
  assert.equal(pack.filter(site => site.cat === 'exposition').length, 11);
  assert.equal(pack.filter(site => site.archival?.length).length, 7);
  const [cunningham] = searchSites('Cunningham Hall', 'exposition');
  assert.equal(cunningham.id, 'landmark-seattle-cunningham-hall');
  assert.equal(cunningham.status, 'Relocated');
  assert.match(cunningham.association, /1909/);
  const [cleveland] = searchSites('Great Lakes Exposition', 'exposition');
  assert.equal(cleveland.id, 'landmark-cleveland-public-auditorium');
  assert.equal(cleveland.year, '1922');
  assert.match(cleveland.association, /1936–37/);
  const [texarkana] = searchSites('Texarkana U.S. Post Office');
  assert.equal(texarkana.id, 'landmark-texarkana-us-post-office-courthouse');
  assert.match(texarkana.then.text, /Arkansas–Texas boundary/);
  assert.equal(mapSites(searchSites('Texarkana U.S. Post Office'), false).length, 1);
  assert.ok(pack.includes(cunningham) && pack.includes(cleveland) && pack.includes(texarkana));
  assert.deepEqual(mapSites(sites, true).map(site => site.id), ['stl-palace-wings']);
});
