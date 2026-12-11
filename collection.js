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

  const capitols = [
    ['ca', 'California', 'Sacramento', 38.5767, -121.4934, '1869', 'https://capitolmuseum.ca.gov/'],
    ['tx', 'Texas', 'Austin', 30.2747, -97.7404, '1888', 'https://tspb.texas.gov/prop/tc/tc/capitol.html'],
    ['co', 'Colorado', 'Denver', 39.7393, -104.9849, '1894', 'https://capitol.colorado.gov/'],
    ['ut', 'Utah', 'Salt Lake City', 40.7774, -111.8882, '1916', 'https://utahstatecapitol.utah.gov/'],
    ['mn', 'Minnesota', 'Saint Paul', 44.9552, -93.1022, '1905', 'https://www.mnhs.org/capitol'],
    ['wi', 'Wisconsin', 'Madison', 43.0747, -89.3842, '1917', 'https://capitol.wisconsin.gov/'],
    ['ia', 'Iowa', 'Des Moines', 41.5912, -93.6039, '1886', 'https://www.legis.iowa.gov/resources/tourCapitol'],
    ['ks', 'Kansas', 'Topeka', 39.0480, -95.6780, '1903', 'https://www.kshs.org/p/kansas-state-capitol/18603'],
    ['pa', 'Pennsylvania', 'Harrisburg', 40.2644, -76.8836, '1906', 'https://www.pacapitol.com/'],
    ['ma', 'Massachusetts', 'Boston', 42.3588, -71.0638, '1798', 'https://www.sec.state.ma.us/divisions/state-house-tours/'],
    ['va', 'Virginia', 'Richmond', 37.5388, -77.4339, '1788', 'https://virginiacapitol.gov/'],
    ['wa', 'Washington', 'Olympia', 47.0358, -122.9057, '1928', 'https://des.wa.gov/services/facilities-and-leasing-management/capitol-campus']
  ];
  for (const [id, state, city, lat, lng, year, url] of capitols) {
    const sources = [[state + ' official capitol visitor information', url]];
    records.push({
      id: id + '-capitol', kind: 'structure', cat: 'civic', reviewed: true,
      civicUse: 'capitol', name: state + ' State Capitol', place: city + ', ' + state,
      year, status: 'Standing', lat, lng,
      then: {text: 'Built as the seat of ' + state + ' state government.', sources},
      now: {text: 'The historic capitol remains a state government building with public visitor information provided by its official steward.', sources}
    });
  }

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

  const structureSymbols = {'capitol': '★', 'courthouse': '⚖', 'post office': '✉', 'federal building': '▥', 'municipal building': '▤'};
  function symbolFor(site) {
    return structureSymbols[site.civicUse] || (site.cat === 'exposition' ? '✦' : '?');
  }

  return {symbolFor, sites, byId, randomSites, isEligible, searchSites, mapSites};
})();

if (typeof module !== 'undefined') module.exports = AtlasCollection;
