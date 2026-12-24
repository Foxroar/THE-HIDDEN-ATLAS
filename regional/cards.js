'use strict';

const uses = new Set(['courthouse', 'municipal building', 'school', 'public park building',
  'museum', 'library', 'station', 'engineering', 'cultural hall']);
const conditions = new Set(['Standing', 'Altered', 'Relocated', 'Rebuilt', 'Demolished', 'Unverified']);

function reviewedCard(row) {
  const year = /\b(\d{4})\b/.exec(row.year || '')?.[1];
  if (!row.approved || row.privateHome || row.sensitive || row.markerOnly || row.ordinaryChurch ||
      row.locationBasis !== 'public property point' || !['construction', 'opening'].includes(row.dateBasis) ||
      !year || +year >= 1970 || !uses.has(row.use) || !row.reason || !row.then || !row.now ||
      !/^([a-z]+-)+[0-9]+$/.test(row.id) || !row.name || !row.place ||
      !Array.isArray(row.point) || row.point.length !== 2 || !row.point.every(Number.isFinite) ||
      Math.abs(row.point[0]) > 85 || Math.abs(row.point[1]) > 180 ||
      !row.sources?.length || !row.sources.every(([label, url]) => label && /^https:\/\//.test(url)) ||
      !conditions.has(row.status || 'Unverified')) return null;
  return {
    id: row.id, name: row.name, place: row.place, region: row.region, tier: 'Location card',
    kind: 'structure', cat: 'civic', reviewed: true, civicUse: row.use, year: row.year,
    lat: row.point[0], lng: row.point[1], status: row.status || 'Unverified',
    then: {text: row.then, sources: row.sources}, now: {text: row.now, sources: row.sources},
    aliases: [row.region, row.use]
  };
}
function loadCards() {
  const rows = require('./review.json');
  const cards = rows.map(reviewedCard);
  if (cards.includes(null) || new Set(cards.map(c => c.id)).size !== cards.length)
    throw new Error('Invalid or duplicate regional approval');
  return cards;
}
module.exports = {loadCards, reviewedCard};
