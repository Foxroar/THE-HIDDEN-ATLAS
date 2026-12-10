const {test} = require('node:test');
const assert = require('node:assert/strict');
const {byId, isEligible, mapSites, randomSites, searchSites, sites} = require('../collection');
const legacy = require('../catalog/legacy-sites');

test('both dates identify one fair and the surviving Palace links back to it', () => {
  const fair = byId.get('stlouis');
  for (const year of ['1903', '1904']) {
    assert.deepEqual(searchSites(`Louisiana Purchase Exposition ${year}`), [fair]);
    assert.deepEqual(searchSites(year).filter(record => record.kind === 'fair'), [fair]);
  }
  const palace = byId.get('stl-palace');
  assert.equal(palace.fairId, fair.id);
  assert.ok(fair.structureIds.includes(palace.id));
  assert.equal(palace.status, 'Altered');
  assert.match(palace.archival[0][1], /loc\.gov\/item\/2007633932/);
});

test('a sourced capitol qualifies and imported records cannot enter visitor surfaces', () => {
  assert.ok(isEligible(byId.get('us-capitol')));
  assert.ok(mapSites(sites, false).includes(byId.get('us-capitol')));
  for (const name of [/Church of St\. Hubert/, /House/]) {
    const record = legacy.find(site => name.test(site.name));
    assert.ok(record, `Expected an imported record matching ${name}`);
    assert.equal(isEligible(record), false);
    assert.deepEqual(mapSites([record], false), []);
    assert.deepEqual(searchSites(record.name), []);
    assert.ok(!randomSites.some(site => site.id === record.id));
    assert.deepEqual(searchSites('', null, new Set([record.id])), []);
  }
  const capitol = byId.get('us-capitol');
  assert.equal(isEligible({...capitol, ordinaryChurch: true}), false);
  assert.equal(isEligible({...capitol, privateHome: true}), false);
  assert.equal(isEligible({...capitol, reviewed: false}), false);
});

test('a missing date, unusual façade, or imported tag alone cannot admit an unresolved structure', () => {
  const candidate = {...byId.get('us-capitol'), cat: 'unresolved', year: '', tags: ['unexplained']};
  assert.equal(isEligible(candidate), false);
  assert.equal(isEligible({...candidate, question: {subject: 'date', text: 'When was it built?'}}), false);
  assert.equal(isEligible({...candidate, question: {...candidate.then, subject: 'original use'}}), true);
});

test('demolished wings are available only on the Then map and absent from default discovery', () => {
  const wings = byId.get('stl-palace-wings');
  assert.ok(!mapSites(sites, false).includes(wings));
  assert.deepEqual(mapSites(sites, true), [wings]);
  assert.ok(!randomSites.includes(wings));
  assert.deepEqual(searchSites('Temporary wings'), []);
  assert.deepEqual(searchSites('Temporary wings', null, null, true), [wings]);
});
