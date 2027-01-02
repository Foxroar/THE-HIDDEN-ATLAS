'use strict';

const AtlasArchitecture = (() => {
  const types = {
    cathedral: ['Cathedral', '#713d59', 'M3 20V8l3-5 3 5v12m6 0V8l3-5 3 5v12M9 20V10l3-3 3 3v10M3 20h18 M11 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0'],
    federal: ['Federal building', '#2d5273', 'M2 9h20L12 3 2 9zm2 11h16m-14-9v7m4-7v7m4-7v7m4-7v7'],
    capitol: ['Capitol', '#766024', 'M2 20h20M4 20v-7h16v7M6 13a6 6 0 0 1 12 0M12 7V3m-3 17v-5m6 5v-5'],
    fair: ['Fair pavilion', '#80482a', 'M3 20V11l9-7 9 7v9H3zm0-9h18m-14 9v-6m5 6v-6m5 6v-6'],
    station: ['Station', '#35624e', 'M3 20h18M5 20V9a7 7 0 0 1 14 0v11m-9 0v-5h4v5m-2-12v3l2 1'],
    engineering: ['Engineering', '#475665', 'M2 9h20M2 11h20M3 20v-3a4 4 0 0 1 8 0v3m2 0v-3a4 4 0 0 1 8 0v3'],
    fort: ['Fortification', '#793f32', 'M12 2l3 5 6 1-3 5 2 6-6-1-2 4-2-4-6 1 2-6-3-5 6-1z'],
    earthwork: ['Earthwork', '#5c4c73', 'M2 20h20M4 17c3 0 3-7 8-7s5 7 8 7M7 14l3-1 4 1'],
    civic: ['Civic building', '#426356', 'M4 20V6h16v14M2 20h20M8 9v3m4-3v3m4-3v3m-6 8v-5h4v5'],
    other: ['Structure', '#615039', 'M4 20V9l8-6 8 6v11H4m6 0v-6h4v6']
  };
  const civicForms = {
    courthouse: 'courthouse', 'municipal building': 'municipal', school: 'school',
    'public park building': 'park', museum: 'museum', library: 'library',
    'cultural hall': 'hall'
  };
  for (const [label, key] of Object.entries(civicForms)) {
    const [, color, path] = types[key === 'courthouse' ? 'federal' : 'civic'];
    types[key] = [label[0].toUpperCase() + label.slice(1), color, path];
  }
  const civicUses = new Set(['capitol', 'courthouse', 'post office', 'federal building', 'municipal building',
    'school', 'public park building', 'museum', 'library', 'station', 'engineering', 'cultural hall']);
  function typeFor(site) {
    if (Object.hasOwn(types, site.architectureType)) return site.architectureType;
    if (site.cat === 'exposition') return 'fair';
    if (['capitol', 'station', 'engineering'].includes(site.civicUse)) return site.civicUse;
    if (site.civicUse === 'federal building' || site.civicUse === 'post office') return 'federal';
    return civicForms[site.civicUse] || 'other';
  }
  function matches(site, category) {
    return !category || category === 'all' || site.cat === category || category === 'type-' + typeFor(site)
      || (category === 'type-federal' && site.stewardship === 'Federal');
  }
  function icon(site, size = 24) {
    const [, color, path] = types[typeFor(site)];
    const badge = site.status === 'Demolished' ? 'M17 17l5 5m0-5l-5 5'
      : ['Altered', 'Rebuilt', 'Relocated'].includes(site.status) ? 'M17 19h5m-2.5-2.5v5' : '';
    return `<svg class="architecture-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
      <path d="${path}" fill="none" stroke="${color}" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"/>
      ${badge ? `<circle cx="19.5" cy="19.5" r="4" fill="#f6e7c2"/><path d="${badge}" stroke="#703923" stroke-width="1.4"/>` : ''}
    </svg>`;
  }
  return {types, civicUses, typeFor, matches, icon};
})();
if (typeof module !== 'undefined') module.exports = AtlasArchitecture;
