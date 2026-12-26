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

test('Phase 1 landmarks have stable identity, sourced origins and consistent taxonomy', () => {
  const {types, typeFor, icon} = require('../architecture');
  const records = require('../regional/national.json');
  const landmarks = sites.filter(site => site.tier === 'Landmark');
  assert.deepEqual(landmarks.map(s => s.id), records.map(s => s.id));
  assert.ok(landmarks.length >= 12 && landmarks.length <= 18);
  assert.equal(new Set(sites.map(s => s.id)).size, sites.length);
  assert.equal(new Set(sites.map(s => s.name + ',' + s.place)).size, sites.length);
  assert.deepEqual([...new Set(landmarks.map(s => s.region))].sort(), ['East', 'Midwest', 'West']);
  for (const site of landmarks) {
    assert.ok(site.then.sources.length && site.now.sources.length && site.locationSource && site.statusAsOf);
    assert.ok(searchSites('', 'type-' + typeFor(site)).includes(site));
    assert.ok(mapSites(sites, false).includes(site));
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
    {status:'Relocated', alteration:''}]) assert.equal(reviewedCard({...raw,...invalid}), null);
  assert.equal(reviewedCard({...raw,status:undefined}).status, 'Unverified');
  assert.equal(searchSites('Hoover Dam','type-federal').length,1);
});
