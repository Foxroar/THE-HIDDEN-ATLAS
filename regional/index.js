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

function visibleGroups(index, candidates, zoom, contains = () => true) {
  const byId = new Map(candidates.map(site => [site.id, site]));
  const cells = index[Math.min(18, Math.max(2, Math.floor(zoom)))];
  return Object.values(cells).map(ids => ids.map(id => byId.get(id)).filter(site => site && contains(site)))
    .filter(members => members.length);
}

// The final place component is the reviewed state (or one shared border location).
function stateOf(site) {
  return site.place.split(', ').at(-1);
}

function inOverviewArea(site, state = null) {
  const siteState = stateOf(site);
  return state ? siteState === state : !['Alaska', 'Hawaii'].includes(siteState);
}

function stateGroups(candidates) {
  const groups = new Map();
  for (const site of candidates) {
    const state = stateOf(site);
    if (!groups.has(state)) groups.set(state, []);
    groups.get(state).push(site);
  }
  return [...groups.values()];
}

// Keep whole state groups together on the overview. Only coalesce neighbors whose
// touch targets would overlap. Recheck the new center after every combination.
function spacedGroups(groups, project, distance = 46) {
  const position = members => ({members, ...project(members)});
  const placed = groups.map(position);
  while (true) {
    let nearest = Infinity;
    let pair;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const dx = Math.abs(placed[i].x - placed[j].x);
        const dy = Math.abs(placed[i].y - placed[j].y);
        const gap = dx * dx + dy * dy;
        if (dx < distance && dy < distance && gap < nearest) {
          nearest = gap;
          pair = [i, j];
        }
      }
    }
    if (!pair) return placed.map(entry => entry.members);
    const [i, j] = pair;
    placed[i] = position(placed[i].members.concat(placed[j].members));
    placed.splice(j, 1);
  }
}

if (typeof module !== 'undefined') module.exports = {buildIndex, visibleGroups, stateOf, inOverviewArea, stateGroups, spacedGroups};
