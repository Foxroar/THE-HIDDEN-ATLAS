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


test('one documented visual exhibit is attached to the Palace without changing the clean map', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const palace = byId.get('stl-palace');
  assert.deepEqual(sites.filter(site => site.visualExhibit), [palace]);
  const {note, cards} = palace.visualExhibit;
  assert.match(note, /different viewpoints/);
  assert.match(note, /not an aligned/);
  assert.deepEqual(cards.map(card => card.era), ['Then', 'Now']);
  assert.deepEqual(cards.map(card => card.date), ['1904', '21 October 2018']);
  assert.match(cards[0].credit, /Missouri History Museum, N25565/);
  assert.match(cards[0].rights[0], /Public domain/);
  assert.match(cards[1].credit, /Perpigfr/);
  assert.equal(cards[1].rights[1], 'https://creativecommons.org/licenses/by-sa/4.0/');
  for (const card of cards) {
    assert.ok(card.caption && card.alt && card.credit && card.treatment);
    assert.ok(card.source[1].startsWith('https://'));
    assert.ok(card.rights[1].startsWith('https://'));
    assert.ok(card.width > 0 && card.height > 0);
    const bytes = fs.readFileSync(path.join(__dirname, '..', card.src));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.ok(bytes.length > 10000);
  }
  assert.equal(mapSites(sites.filter(site => !site.tier), false).length, 14);
  assert.deepEqual(mapSites(sites, true).map(site => site.id), ['stl-palace-wings']);
  assert.equal(sites.filter(site => !site.tier).length, 16);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /renderVisualExhibit\(site.visualExhibit\)/);
  assert.match(html, /\(fromMap \|\| site.visualExhibit\) \? mapShell : collectionPanel/);
  assert.match(html, /alt="\$\{esc\(card.alt\)\}"/);
  assert.match(html, /sourceLinks\(\[card.source, card.rights\]\)/);
});

test('shared geometry never creates a documented relationship or a public home pin', () => {
  const {relationsFor, discoveryPath} = require('../collection');
  const capitol = {...byId.get('us-capitol'), geometry: 'dome'};
  const california = {...byId.get('ca-capitol'), geometry: 'dome'};
  assert.ok(capitol.then.sources.length && california.then.sources.length);
  assert.deepEqual(relationsFor(capitol.id), []);
  assert.deepEqual(relationsFor(california.id), []);
  assert.deepEqual(discoveryPath, ['stl-palace', 'stl-palace-wings', 'stlouis']);
  for (const id of discoveryPath) {
    for (const relation of relationsFor(id)) {
      assert.ok(relation.sources.length);
      assert.match(relation.type, /^Documented (architectural relationship|shared event)$/);
    }
  }
  assert.deepEqual(mapSites([{...capitol, privateHome: true}], false), []);
  assert.ok(mapSites(sites, false).every(site => !site.privateHome));
});
