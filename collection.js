'use strict';

const AtlasCollection = (() => {
  const timeline = ['Library of Congress fair timeline', 'https://guides.loc.gov/chronicling-america-worlds-fair-st-louis'];
  const museum = ['Saint Louis Art Museum building history', 'https://www.slam.org/blog/art-in-the-architecture-from-festival-hall-to-the-farrell-auditorium/'];
  const plan = ['Library of Congress 1904 fair ground plan', 'https://www.loc.gov/item/2007633932/'];
  const capitol = ['Architect of the Capitol building history', 'https://www.aoc.gov/explore-capitol-campus/buildings-grounds/united-states-capitol'];
  const statuses = new Set(['Standing', 'Altered', 'Relocated', 'Rebuilt', 'Demolished', 'Unverified']);

  const records = [
    {
      id: 'stlouis', kind: 'fair', cat: 'exposition', reviewed: true,
      name: 'Louisiana Purchase Exposition', place: 'St. Louis, Missouri',
      year: '1903 dedication · 1904 opening',
      aliases: ['St Louis World’s Fair', 'Saint Louis World Fair', 'Forest Park'],
      then: {text: 'The exposition was dedicated on April 30, 1903, and opened to the public on April 30, 1904.', sources: [timeline]},
      now: {text: 'The permanent core of the Palace of Fine Arts survives in Forest Park as the Saint Louis Art Museum.', sources: [museum]},
      archival: [plan],
      structureIds: ['stl-palace', 'stl-palace-wings']
    },
    {
      id: 'stl-palace', kind: 'structure', cat: 'exposition', reviewed: true,
      name: 'Palace of Fine Arts', place: 'St. Louis, Missouri', year: '1904',
      aliases: ['Saint Louis Art Museum', 'Forest Park'],
      status: 'Altered', lat: 38.6391, lng: -90.2948, fairId: 'stlouis',
      then: {text: 'The Palace displayed fine art at the Louisiana Purchase Exposition. A permanent central building was flanked by temporary exhibition wings.', sources: [museum, plan]},
      now: {text: 'The permanent central building survives as the Saint Louis Art Museum. The fair’s temporary wings were removed. The museum’s present additions belong to its later building history.', sources: [museum]},
      archival: [plan],
      structureIds: ['stl-palace-wings']
    },
    {
      id: 'stl-palace-wings', kind: 'structure', cat: 'exposition', reviewed: true,
      name: 'Temporary wings of the Palace of Fine Arts', place: 'St. Louis, Missouri',
      year: '1904', status: 'Demolished', lat: 38.6391, lng: -90.2948, fairId: 'stlouis',
      then: {text: 'Temporary wings provided additional exhibition space alongside the permanent Palace of Fine Arts. The marker indicates the Palace site as a whole.', sources: [museum, plan]},
      now: {text: 'The temporary wings were removed after the fair. The central Palace building survives.', sources: [museum]},
      archival: [plan]
    },
    {
      id: 'us-capitol', kind: 'structure', cat: 'civic', reviewed: true, civicUse: 'capitol',
      name: 'United States Capitol', place: 'Washington, D.C.', year: '1793 onward',
      status: 'Altered', lat: 38.8899, lng: -77.0091,
      then: {text: 'The cornerstone was laid in 1793. Congress first met in the building in 1800.', sources: [capitol]},
      now: {text: 'The expanded Capitol remains the meeting place of the United States Congress.', sources: [capitol]}
    }
  ];

  const civicUses = new Set(['capitol', 'courthouse', 'post office', 'federal building', 'municipal building']);
  function hasEvidence(claim) {
    return Boolean(claim?.text?.trim() && claim.sources?.some(([label, url]) => label && /^https:\/\//.test(url)));
  }

  function isEligible(record) {
    if (record.reviewed !== true || !hasEvidence(record.then) || !hasEvidence(record.now)) return false;
    if ((record.privateHome || record.ordinaryChurch) && !hasEvidence(record.collectionTie)) return false;
    if (record.kind === 'fair') return record.cat === 'exposition';
    if (record.kind !== 'structure' || !statuses.has(record.status)) return false;
    if (record.cat === 'civic') return civicUses.has(record.civicUse);
    if (record.cat === 'exposition') return Boolean(record.fairId);
    return record.cat === 'unresolved' && ['date', 'builder', 'original use'].includes(record.question?.subject)
      && hasEvidence(record.question);
  }

  const eligible = records.filter(isEligible);
  const fairs = new Set(eligible.filter(record => record.kind === 'fair').map(record => record.id));
  const sites = eligible.filter(record => !record.fairId || fairs.has(record.fairId));
  const byId = new Map(sites.map(site => [site.id, site]));
  const randomSites = sites.filter(site => site.status !== 'Demolished');

  function searchSites(query, category, saved, includeDemolished = false) {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return sites.filter(site => {
      if (!includeDemolished && site.status === 'Demolished') return false;
      if (saved && !saved.has(site.id)) return false;
      if (category && category !== 'all' && site.cat !== category) return false;
      const text = [site.name, site.place, site.year, ...(site.aliases || [])].join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    });
  }

  function mapSites(candidates, thenLayer) {
    return candidates.filter(site => byId.get(site.id) === site && site.kind === 'structure'
      && !site.privateHome && Number.isFinite(site.lat) && Number.isFinite(site.lng)
      && (site.status === 'Demolished') === thenLayer);
  }

  return {sites, byId, randomSites, isEligible, searchSites, mapSites};
})();

if (typeof module !== 'undefined') module.exports = AtlasCollection;
