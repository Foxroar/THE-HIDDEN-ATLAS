'use strict';

const architecture = require('../architecture');
const conditions = new Set(['Standing', 'Altered', 'Relocated', 'Rebuilt', 'Demolished', 'Unverified']);

function reviewedCard(row) {
  const landmark = row.tier === 'Landmark';
  const year = /\b(\d{4})\b/.exec(row.year || '')?.[1];
  if (!row.approved || row.privateHome || row.sensitive || row.markerOnly || row.ordinaryChurch ||
      row.locationBasis !== 'public property point' || !['construction', 'opening'].includes(row.dateBasis) ||
      !year || +year >= 1970 || !(landmark ? Object.hasOwn(architecture.types, row.architectureType) : architecture.civicUses.has(row.use)) || !row.reason || !row.then || !row.now ||
      !(landmark ? /^landmark-[a-z0-9-]+$/.test(row.id) : /^([a-z]+-)+[0-9]+$/.test(row.id)) || !row.name || !row.place ||
      !Array.isArray(row.point) || row.point.length !== 2 || !row.point.every(Number.isFinite) ||
      Math.abs(row.point[0]) > 85 || Math.abs(row.point[1]) > 180 ||
      !row.sources?.length || !row.sources.every(([label, url]) => label && /^https:\/\//.test(url)) ||
      !conditions.has(row.status || 'Unverified')) return null;
  if (landmark && (
    (row.construction?.start ?? row.construction?.completion) !== Number(year) || row.era !== 'Historic' || !row.statusAsOf ||
    (row.archival && (!Array.isArray(row.archival) || !row.archival.every(([label, url]) => label && /^https:\/\//.test(url)))) ||
    !row.access || !row.evidenceRights || !row.locationSource?.[0] || !/^https:\/\//.test(row.locationSource[1]) ||
    ![row.thenSources, row.nowSources].every(sources =>
      sources?.length && sources.every(([label, url]) => label && /^https:\/\//.test(url))) ||
    (['Relocated', 'Rebuilt'].includes(row.status) && !row.alteration)
  )) return null;
  return {
    id: row.id, name: row.name, place: row.place, region: row.region, tier: landmark ? 'Landmark' : 'Location card',
    kind: 'structure', locationBasis: row.locationBasis, cat: landmark && row.architectureType === 'fair' ? 'exposition' : 'civic', reviewed: true, civicUse: row.use, year: row.year,
    lat: row.point[0], lng: row.point[1], status: row.status || 'Unverified',
    architectureType: landmark ? row.architectureType : architecture.typeFor({civicUse: row.use}),
    ...(landmark ? {construction: row.construction, alteration: row.alteration, stewardship: row.stewardship,
      association: row.association, era: row.era, statusAsOf: row.statusAsOf,
      reason: row.reason, archival: row.archival, access: row.access, evidenceRights: row.evidenceRights, locationSource: row.locationSource} : {}),
    then: {text: row.then, sources: row.thenSources || row.sources},
    now: {text: row.now, sources: row.nowSources || row.sources},
    aliases: [row.region, row.use, ...(row.aliases || [])].filter(Boolean)
  };
}
function loadCards() {
  const rows = [...require('./review.json'), ...require('./national.json')];
  const cards = rows.map(reviewedCard);
  if (cards.includes(null) || new Set(cards.map(c => c.id)).size !== cards.length)
    throw new Error('Invalid or duplicate regional approval');
  return cards;
}
module.exports = {loadCards, reviewedCard};
