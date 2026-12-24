'use strict';

// Web Mercator cells approximately 64 CSS pixels wide at their zoom.
function gridKey(site, zoom) {
  const scale = 4 * 2 ** zoom;
  const lat = site.lat * Math.PI / 180;
  const x = Math.floor((site.lng + 180) / 360 * scale);
  const y = Math.floor((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * scale);
  return x + '/' + y;
}

function buildIndex(sites) {
  const levels = {};
  for (let zoom = 2; zoom <= 18; zoom++) {
    const cells = {};
    for (const site of sites) (cells[gridKey(site, zoom)] ??= []).push(site.id);
    levels[zoom] = cells;
  }
  return levels;
}

function visibleGroups(index, candidates, zoom, contains) {
  const byId = new Map(candidates.map(site => [site.id, site]));
  const cells = index[Math.min(18, Math.max(2, Math.floor(zoom)))];
  return Object.values(cells).map(ids => ids.map(id => byId.get(id)).filter(site => site && contains(site)))
    .filter(members => members.length);
}

if (typeof module !== 'undefined') module.exports = {buildIndex, visibleGroups};
