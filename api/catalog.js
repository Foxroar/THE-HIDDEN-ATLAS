const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const { mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { gunzipSync } = require('node:zlib');

const PAGE_SIZE = 48;
const FIELDS = 's.id,s.name,s.city,s.state,s.lat,s.lng,s.kind,s.status,s.date,s.date_type AS dateType';
const LABELS = {
  nrhp: 'National Register of Historic Places',
  macris: 'Massachusetts Historical Commission',
  loc: 'Library of Congress architecture and engineering survey'
};
let db;
let snapshotFile;

function openCatalog() {
  if (!snapshotFile) {
    const bundled = path.join(process.cwd(), 'catalog', 'snapshot.sqlite.gz');
    const contents = gunzipSync(readFileSync(bundled), {maxOutputLength: 225 * 1024 * 1024});
    const temporary = path.join(mkdtempSync(path.join(tmpdir(), 'hidden-atlas-')), 'catalog.sqlite');
    writeFileSync(temporary, contents, {mode: 0o600});
    snapshotFile = temporary;
  }
  return new DatabaseSync(snapshotFile, {readOnly: true});
}

// A registry listing, a survey, or a marker date does not establish a construction date.
function initializeDiscovery(db) {
  const cutoff = new Date().getUTCFullYear() - 100;
  db.function('old_structure', {deterministic: true}, (name, kind, date, type) => {
    if (!['building', 'structure'].includes(kind) || type !== 'Construction'
        || /\b(?:church(?:es)?|bridges?|viaducts?|cathedrals?|chapels?)\b/i.test(name)) return 0;
    const years = (date.match(/\b(?:1[5-9]|20)\d{2}\b/g) || []).map(Number);
    return Number(years.length > 0 && years.every(year => year <= cutoff));
  });
  db.exec(`CREATE TEMP TABLE discovery_sites (rowid INTEGER PRIMARY KEY);
    INSERT INTO discovery_sites SELECT rowid FROM sites WHERE old_structure(name, kind, date, date_type) = 1;`);
}

function hydrate(sites) {
  if (!sites.length) return sites;
  const byId = new Map(sites.map(site => [site.id, {...site, sources: [], events: []}]));
  const marks = sites.map(() => '?').join(',');
  for (const row of db.prepare(`SELECT * FROM sources WHERE site_id IN (${marks}) ORDER BY id`).all(...byId.keys())) {
    const site = byId.get(row.site_id);
    site.sources.push([metadata().sources?.[row.source]?.label || LABELS[row.source] || row.source, row.url]);
    if (row.date) site.events.push({date: row.date, type: row.date_type});
  }
  return [...byId.values()];
}

function getSites(ids) {
  if (!ids.length || ids.length > PAGE_SIZE || ids.some(id => !/^[A-Za-z0-9.-]{1,80}$/.test(id))) return null;
  const marks = ids.map(() => '?').join(',');
  const results = db.prepare(`
    SELECT source.id AS requestedId,${FIELDS}
    FROM sources source JOIN sites s ON s.id=source.site_id
    WHERE source.id IN (${marks})
  `).all(...ids);
  const records = hydrate([...new Map(results.map(row => [row.id, row])).values()]);
  const byId = new Map(records.map(record => [record.id, record]));
  return results.map(({requestedId, id}) => ({...byId.get(id), requestedId}));
}

function search(params) {
  const offset = integer(params.get('offset'), 0, 0, 500000);
  const limit = integer(params.get('limit'), PAGE_SIZE, 1, PAGE_SIZE);
  const query = params.get('q') || '';
  const tokens = query.slice(0, 160).match(/[\p{L}\p{N}]+/gu) || [];
  const terms = tokens.slice(0, 12).map(token => `"${token}"*`).join(' AND ');
  if (query.trim() && !terms) return {total: 0, sites: []};
  const discovery = 'FROM sites s JOIN discovery_sites d ON d.rowid=s.rowid';
  const vanished = params.get('topic') === 'vanished';
  const demolished = "s.kind = 'building' AND s.status = 'Demolished'";
  if (vanished && !terms) {
    const total = db.prepare(`SELECT count(*) AS n ${discovery} WHERE ${demolished}`).get().n;
    const rows = db.prepare(`SELECT ${FIELDS} ${discovery} WHERE ${demolished} ORDER BY s.rowid LIMIT ? OFFSET ?`).all(limit, offset);
    return {total, sites: hydrate(rows)};
  }
  if (!terms) {
    return {
      total: metadata().discoverySites,
      sites: hydrate(db.prepare(`SELECT ${FIELDS} ${discovery} ORDER BY s.rowid LIMIT ? OFFSET ?`).all(limit, offset))
    };
  }
  const scope = `FROM search JOIN sites s ON s.rowid=search.rowid JOIN discovery_sites d ON d.rowid=s.rowid WHERE search MATCH ?${vanished ? ' AND ' + demolished : ''}`;
  const total = db.prepare(`SELECT count(*) AS n ${scope}`).get(terms).n;
  const rows = db.prepare(`
    SELECT ${FIELDS} ${scope}
    ORDER BY bm25(search,8,1),s.id LIMIT ? OFFSET ?
  `).all(terms, limit, offset);
  return {total, sites: hydrate(rows)};
}

function integer(value, fallback, minimum, maximum) {
  const parsed = value === null ? fallback : Number(value);
  return Number.isInteger(parsed) ? Math.max(minimum, Math.min(parsed, maximum)) : fallback;
}

function mapResults(params) {
  const bounds = (params.get('bbox') || '').split(',').map(value => value.trim() ? Number(value) : NaN);
  if (bounds.length !== 4 || bounds.some(value => !Number.isFinite(value))) return null;
  const [west, south, east, north] = bounds;
  if (south >= north || west >= east || Math.abs(west) > 720 || Math.abs(east) > 720 || south < -90 || north > 90) return null;
  const zoom = integer(params.get('zoom'), 4, 0, 20);
  const width = Math.min(360, east - west);
  const start = ((west + 180) % 360 + 360) % 360 - 180;
  const end = start + width;
  const windows = end > 180 ? [[start, 180], [-180, end - 360]] : [[start, end]];
  const candidates = windows.map(() => `
    SELECT spatial.rowid FROM spatial
    WHERE east >= ? AND west <= ? AND north >= ? AND south <= ?
  `).join(' UNION ALL ');
  const args = windows.flatMap(([left, right]) => [left, right, south, north]);
  const columns = integer(params.get('columns'), 22, 4, 24);
  const rows = integer(params.get('rows'), 15, 4, 16);
  const stepX = Math.max(width / columns, .00005);
  const stepY = Math.max((north - south) / rows, .00005);
  const scoped = `FROM sites s JOIN (${candidates}) r ON s.rowid=r.rowid JOIN discovery_sites d ON d.rowid=s.rowid`;
  const longitude = 'CASE WHEN s.lng < ? THEN s.lng + 360 ELSE s.lng END';
  const groupX = `CAST(((${longitude}) - ?) / ? AS INTEGER)`;
  const groupY = 'CAST((s.lat - ?) / ? AS INTEGER)';
  const groupArgs = [start, start, stepX, south, stepY];
  const areaOrder = params.get('sort') === 'type'
    ? 's.kind COLLATE NOCASE, s.name COLLATE NOCASE, s.id'
    : 's.name COLLATE NOCASE, s.id';
  if (params.has('group')) {
    const group = /^(\d{1,2}),(\d{1,2})$/.exec(params.get('group'));
    if (!group || Number(group[1]) > columns || Number(group[2]) > rows) return null;
    const condition = `WHERE ${groupX} = ? AND ${groupY} = ?`;
    const inputs = [...args, start, start, stepX, Number(group[1]), south, stepY, Number(group[2])];
    const {total} = db.prepare(`SELECT count(*) AS total ${scoped} ${condition}`).get(...inputs);
    const offset = integer(params.get('offset'), 0, 0, 500000);
    const limit = params.has('area') ? 12 : 500;
    const sites = db.prepare(`
      SELECT ${FIELDS} ${scoped} ${condition}
      ORDER BY ${areaOrder} LIMIT ? OFFSET ?
    `).all(...inputs, limit, offset);
    const extent = params.has('area') || !total ? null : db.prepare(`
      SELECT min(s.lat) AS south,max(s.lat) AS north,min(${longitude}) AS west,max(${longitude}) AS east
      ${scoped} ${condition}
    `).get(start, start, ...inputs);
    return {total, sites, extent};
  }
  if (params.has('area')) {
    const offset = integer(params.get('offset'), 0, 0, 500000);
    const total = db.prepare(`SELECT count(*) AS n ${scoped}`).get(...args).n;
    const sites = db.prepare(`SELECT ${FIELDS} ${scoped} ORDER BY ${areaOrder} LIMIT 12 OFFSET ?`).all(...args, offset);
    return {total, sites};
  }
  if (zoom >= 12 && !params.has('individual')) {
    const sites = db.prepare(`SELECT ${FIELDS} ${scoped} LIMIT 151`).all(...args);
    if (sites.length <= 150) return {sites, clusters: []};
  }
  const grouped = db.prepare(`
    SELECT min(s.rowid) AS rowid, count(*) AS count, avg(s.lat) AS lat,
      avg(${longitude}) AS lng, ${groupX} AS cellX, ${groupY} AS cellY
    ${scoped}
    GROUP BY cellX, cellY
  `).all(start, ...groupArgs, ...args);
  const single = db.prepare(`SELECT ${FIELDS} FROM sites s WHERE rowid=?`);
  return {
    sites: grouped.filter(row => params.has('individual') || row.count === 1).map(row => single.get(row.rowid)),
    clusters: params.has('individual') ? [] : grouped.filter(row => row.count > 1)
      .map(({lat, lng, count, cellX, cellY}) => ({lat, lng: lng > 180 ? lng - 360 : lng, count,
        group: `${cellX},${cellY}`}))
  };
}

let snapshotMetadata;
function metadata() {
  if (!snapshotMetadata) {
    snapshotMetadata = JSON.parse(db.prepare('SELECT json FROM metadata').get().json);
    snapshotMetadata.discoverySites = db.prepare('SELECT count(*) AS n FROM discovery_sites').get().n;
  }
  return snapshotMetadata;
}

module.exports = function catalog(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const respond = (status, value) => {
    res.statusCode = status;
    if (status === 200) res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=300');
    res.end(JSON.stringify(value));
  };
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return respond(405, {error: 'Method not allowed'});
  }
  try {
    const params = new URL(req.url, 'http://localhost').searchParams;
    if (!db) {
      const snapshot = openCatalog();
      initializeDiscovery(snapshot);
      db = snapshot;
    }
    if (params.has('bbox')) {
      const result = mapResults(params);
      return result ? respond(200, result) : respond(400, {error: 'Invalid map bounds'});
    }
    if (params.has('ids')) {
      const result = getSites(params.get('ids').split(','));
      return result ? respond(200, {sites: result}) : respond(400, {error: 'Invalid site IDs'});
    }
    if (params.has('meta')) return respond(200, metadata());
    return respond(200, search(params));
  } catch (error) {
    console.error('Catalog request failed', error);
    return respond(503, {error: 'Nationwide catalog temporarily unavailable'});
  }
};
