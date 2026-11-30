#!/usr/bin/env python3
"""Build a read-only Atlas snapshot from public inventories with Python standard libraries."""

import argparse
import csv
import datetime as dt
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile
import time
import unicodedata
from zipfile import ZipFile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from shutil import copyfileobj

ROOT = Path(__file__).resolve().parents[1]
NPS = 'https://mapservices.nps.gov/arcgis/rest/services/cultural_resources/nrhp_locations/MapServer/0/query'
MASS = 'https://s3.us-east-1.amazonaws.com/download.massgis.digital.mass.gov/gdbs/MHC_Inventory_GDB.zip'
LOC_EXPORT = (
    'https://raw.githubusercontent.com/LibraryOfCongress/data-exploration/'
    '087065cd1e89bad45c06095933850bb96c3e77b3/'
    'loc.gov%20JSON%20API/geocoding-hhh/complete_geocoding_results.json'
)
LOC = 'https://www.loc.gov/collections/historic-american-buildings-landscapes-and-engineering-records/'
SOURCE_LABELS = {'nrhp': 'National Register of Historic Places', 'macris': 'Massachusetts Historical Commission', 'loc': 'Library of Congress architecture and engineering surveys'}
STATE_INVENTORIES = {
    'TX': dict(source='tx-markers', label='Texas Historical Commission',
               endpoint='https://gis.thc.texas.gov/arcgis/rest/services/Historical/FeatureServer/2',
               key='OBJECTID', fields='AtlasNum,NAME', portal='https://xapps.thc.texas.gov/HistoricalMarkers'),
    'PA': dict(source='pa-markers', label='Pennsylvania Historical and Museum Commission',
               endpoint='https://mapservices.pasda.psu.edu/server/rest/services/pasda/PHMC/MapServer/0',
               key='OBJECTID', fields='Name,County,Location,Missing_,Categories',
               portal='https://share.phmc.pa.gov/markers/'),
    'WI': dict(source='wi-markers', label='Wisconsin Historical Society',
               endpoint='https://services7.arcgis.com/mKXQynwUY5ekEuTX/ArcGIS/rest/services/Historic_Markers_from_GDB_Hosted_2/FeatureServer/0',
               key='OBJECTID', fields='MarkerNumb,MarkerTitl,MarkerLoca,County,Condition,Theme',
               name='MarkerTitl', ref='MarkerNumb', address='MarkerLoca', subject='Theme', condition='Condition',
               portal='https://wisconsinhistory.org/connect-with-local-history-outreach/wisconsin-state-historical-markers/'),
    'DE': dict(source='de-markers', label='Delaware Public Archives',
               endpoint='https://enterprise.firstmap.delaware.gov/arcgis/rest/services/Society/DE_HistoricMarkers/FeatureServer/0',
               key='OBJECTID', fields='MARKER_NUMBER,MARKER_NAME,STREET_ADDRESS,CITY,HISTORICAL_CATEGORY,CONDITION',
               name='MARKER_NAME', ref='MARKER_NUMBER', address='STREET_ADDRESS', locality='CITY',
               subject='HISTORICAL_CATEGORY', condition='CONDITION',
               portal='https://archives.delaware.gov/delaware-historical-markers/'),
    'NC': dict(source='nc-markers', label='North Carolina Department of Natural and Cultural Resources',
               endpoint='https://gis2.ncdcr.gov/dncrgis/rest/services/NCHHM_Public/NC_Highway_Historical_Markers/MapServer/0',
               key='HPOPUB.DBO.NCMarkers.OBJECTID',
               fields='HPOPUB.DBO.NCMarkers.UniqueKey,HPOPUB.DBO.NCMarkers.MarkerTitle,HPOPUB.DBO.NCHHM_Markers.Location',
               name='HPOPUB.DBO.NCMarkers.MarkerTitle', ref='HPOPUB.DBO.NCMarkers.UniqueKey',
               address='HPOPUB.DBO.NCHHM_Markers.Location',
               portal='https://www.dncr.nc.gov/explore/arts-history/history/division-historical-resources/nc-highway-historical-marker-program'),
}
SOURCE_LABELS.update({config['source']: config['label'] for config in STATE_INVENTORIES.values()})
STATE_CODES = dict(line.split('=', 1) for line in (
    'AL=Alabama|AK=Alaska|AZ=Arizona|AR=Arkansas|CA=California|CO=Colorado|CT=Connecticut|DE=Delaware|'
    'DC=District of Columbia|FL=Florida|GA=Georgia|HI=Hawaii|ID=Idaho|IL=Illinois|IN=Indiana|IA=Iowa|'
    'KS=Kansas|KY=Kentucky|LA=Louisiana|ME=Maine|MD=Maryland|MA=Massachusetts|MI=Michigan|MN=Minnesota|'
    'MS=Mississippi|MO=Missouri|MT=Montana|NE=Nebraska|NV=Nevada|NH=New Hampshire|NJ=New Jersey|'
    'NM=New Mexico|NY=New York|NC=North Carolina|ND=North Dakota|OH=Ohio|OK=Oklahoma|OR=Oregon|'
    'PA=Pennsylvania|RI=Rhode Island|SC=South Carolina|SD=South Dakota|TN=Tennessee|TX=Texas|UT=Utah|'
    'VT=Vermont|VA=Virginia|WA=Washington|WV=West Virginia|WI=Wisconsin|WY=Wyoming'
).split('|'))
STATES = {name.casefold(): code for code, name in STATE_CODES.items()}
SENSITIVE = re.compile(r'archeolog|archaeolog|address restricted|restricted location|burial|cemeter|petroglyph|rock art|sacred site|mound', re.I)


def text(value):
    return ' '.join(str(value or '').split())


def key(value):
    plain = unicodedata.normalize('NFKD', value.lower()).encode('ascii', 'ignore').decode()
    return ' '.join(re.findall(r'[a-z0-9]+', plain))


def fetch_json(url, **params):
    request = Request(url + ('?' + urlencode(params) if params else ''), headers={
        'User-Agent': 'HiddenAtlasCatalog/1.0 (public historic inventories)',
        'Accept': 'application/json',
    })
    for attempt in range(4):
        try:
            with urlopen(request, timeout=50) as response:
                data = json.load(response)
            if 'error' in data:
                raise RuntimeError(f'{url}: {data["error"]}')
            return data
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as error:
            if attempt == 3 or (isinstance(error, HTTPError) and error.code in (400, 401, 403, 404)):
                raise
            time.sleep(2 ** attempt)


def arcgis(endpoint, where, fields):
    listing = fetch_json(endpoint, where=where, returnIdsOnly='true', f='json')
    ids = sorted(listing['objectIds'] or [])
    if not ids or len(ids) != len(set(ids)):
        raise ValueError(f'Missing or duplicate object IDs from {endpoint}')
    id_field = listing['objectIdFieldName']

    def fetch_page(chunk):
        response = fetch_json(endpoint, objectIds=','.join(map(str, chunk)),
                              outFields=f'{id_field},{fields}', outSR=4326, f='json')
        rows = response['features']
        if {row['attributes'][id_field] for row in rows} != set(chunk):
            raise ValueError(f'Incomplete ArcGIS page from {endpoint}; retry the import')
        return rows

    print(f'{endpoint}: {len(ids):,} source rows', flush=True)
    with ThreadPoolExecutor(max_workers=8) as workers:
        return [row for page in workers.map(fetch_page, (ids[i:i + 350] for i in range(0, len(ids), 350))) for row in page]


def state_marker_features(config):
    endpoint = config['endpoint'] + '/query'
    field = config['key']
    expected = fetch_json(endpoint, where='1=1', returnCountOnly='true', f='json')['count']
    result = []
    last = -1
    while len(result) < expected:
        fields = f'{field},{config["fields"]}'
        page = fetch_json(endpoint, where=f'{field}>{last}', orderByFields=field,
                          outFields=fields, resultRecordCount=1000, outSR=4326, f='json')
        rows = page['features']
        identifiers = [row['attributes'][field] for row in rows]
        if not identifiers or identifiers != sorted(set(identifiers)) or identifiers[0] <= last:
            raise ValueError(f'Incomplete or unordered state inventory: {endpoint}')
        last = identifiers[-1]
        result.extend(rows)
    if not result or len(result) != expected:
        raise ValueError(f'State inventory changed during retrieval: {endpoint}')
    print(f'{config["label"]}: {expected:,} source rows')
    return result


def state_marker_rows(state, config, rows):
    bounds = {'TX': (25.5, 37, -107, -93), 'PA': (39.6, 42.6, -81, -74.5),
              'WI': (42.4, 47.4, -93, -86.2), 'DE': (38.4, 39.9, -75.9, -74.9),
              'NC': (33.7, 36.7, -84.5, -75.3)}
    south, north, west, east = bounds[state]
    for feature in rows:
        a, g = feature['attributes'], feature.get('geometry') or {}
        coords = point(g.get('y'), g.get('x'))
        if not coords or not (south <= coords[0] <= north and west <= coords[1] <= east):
            continue
        name = text(a.get(config.get('name', 'NAME' if state == 'TX' else 'Name')))
        locality = text(a.get(config.get('locality', 'County')))
        address = text(a.get(config.get('address', 'Location')))
        subjects = text(a.get(config.get('subject', 'Categories')))
        if not name or SENSITIVE.search(f'{name} {address} {subjects}'):
            continue
        if text(a.get('Missing_')).casefold() in {'yes', 'y', 'true'}:
            continue
        if re.search(r'\b(missing|removed|not installed|not erected)\b', text(a.get(config.get('condition'))), re.I):
            continue
        url = config['portal']
        ref = text(a.get(config.get('ref', 'AtlasNum' if state == 'TX' else config['key'])))
        if state == 'PA':
            ref = hashlib.sha256(key(f'{name} {locality} {address}').encode()).hexdigest()[:20]
        elif state == 'TX' and ref.isdigit():
            url = f'https://atlas.thc.texas.gov/Details/{ref}'
        if not re.fullmatch(r'[A-Za-z0-9.-]{1,40}', ref):
            continue
        yield dict(id=f'{config["source"]}-{ref}', source=config['source'], name=name, city=locality,
                   state=state, coords=coords, kind='historical marker', address=address, date='',
                   dateType='', status='', aliases=[], terms=[subjects], url=url)


def point(lat, lng):
    if not isinstance(lat, (int, float)) or not isinstance(lng, (int, float)):
        return None
    if not (math.isfinite(lat) and math.isfinite(lng) and 18 <= lat <= 72 and (lng <= -60 or lng >= 170) and abs(lng) <= 180):
        return None
    return round(lat, 5), round(lng, 5)


def nps_rows(rows):
    for feature in rows:
        a, g = feature['attributes'], feature.get('geometry') or {}
        ref, name, address = (text(a.get(field)) for field in ('NRIS_Refnum', 'RESNAME', 'Address'))
        state = STATES.get(text(a.get('State')).casefold())
        coords = point(g.get('y'), g.get('x'))
        kind = text(a.get('ResType')).lower()
        if (not re.fullmatch(r'[0-9A-Za-z]{5,16}', ref) or not name or not state or not coords
                or kind not in {'building', 'structure', 'district', 'object'}
                or SENSITIVE.search(' '.join([name, address, text(a.get('CONSTRANT'))]))
                or address.casefold() in {'restricted', 'withheld', 'not for publication'}):
            continue
        listed = re.match(r'^\d{4}(?:-\d{2})?', text(a.get('CertDate')))
        yield dict(id=f'nrhp-{ref}', source='nrhp', name=name, city=text(a.get('City')) or text(a.get('County')),
                   state=state, coords=coords, kind=kind, address=address, date=listed[0] if listed else '',
                   dateType='Listed', status='', aliases=[],
                   url=f'https://npgallery.nps.gov/AssetDetail/NRIS/{ref}')


def mass_features(archive):
    fields = 'MHCN,DEMOLISHED,TYPE,HISTORIC_N,COMMON_NAM,ADDRESS,TOWN_NAME,CONSTRUCTI,USE_TYPE'
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        if not archive:
            archive = directory / 'mass.zip'
            with urlopen(MASS, timeout=90) as source, archive.open('wb') as target:
                copyfileobj(source, target)
        with ZipFile(archive) as source:
            for name in source.namelist():
                parts = Path(name).parts
                if len(parts) == 2 and parts[0] == 'MHC_Inventory.gdb' and parts[1] not in {'.', '..'}:
                    target = directory / parts[0] / parts[1]
                    target.parent.mkdir(exist_ok=True)
                    with source.open(name) as item, target.open('wb') as out:
                        copyfileobj(item, out)
        raw = subprocess.check_output([
            'ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-where',
            "TYPE IN ('Building','Structure')", '-select', fields,
            '/vsistdout/', str(directory / 'MHC_Inventory.gdb'), 'MHCINV_PT',
        ])
    features = json.loads(raw)['features']
    if not features:
        raise ValueError('No eligible records in the MassGIS archive')
    return [
        {'attributes': feature['properties'],
         'geometry': dict(zip(('x', 'y'), (feature.get('geometry') or {}).get('coordinates', [])))}
        for feature in features
    ]


def mass_rows(rows):
    for feature in rows:
        a, g = feature['attributes'], feature.get('geometry') or {}
        ref, city, address = (text(a.get(field)) for field in ('MHCN', 'TOWN_NAME', 'ADDRESS'))
        historic, common = text(a.get('HISTORIC_N')), text(a.get('COMMON_NAM'))
        name = historic or common or address
        coords = point(g.get('y'), g.get('x'))
        kind = text(a.get('TYPE')).lower()
        if (not re.fullmatch(r'[A-Za-z0-9.-]+', ref) or not name or not city or not coords
                or kind not in {'building', 'structure'}
                or SENSITIVE.search(f'{name} {address}') or address.casefold() in {'restricted', 'withheld'}):
            continue
        construction = a.get('CONSTRUCTI')
        year = (str(dt.datetime.fromtimestamp(construction / 1000, dt.timezone.utc).year)
                if isinstance(construction, (int, float)) and construction
                else text(construction) if re.search(r'\b(?:1[5-9]|20)\d{2}\b', text(construction)) else '')
        use = [item.strip() for item in text(a.get('USE_TYPE')).split(';') if item.strip()]
        yield dict(id=f'ma-{ref.lower()}', source='macris', name=name, city=city, state='MA', coords=coords,
                   address=address, kind=kind, date=year, dateType='Construction',
                   status='Demolished' if text(a.get('DEMOLISHED')).lower() in {'y', 'yes'} else '',
                   aliases=sorted(other for other in {historic, common} if other and other != name), terms=use,
                   url=f'https://mhc-macris.net/details?mhcid={ref}')


def loc_records(path):
    if path:
        with path.open() as source:
            payload = json.load(source)
        yield from normalize_loc_export(payload)
        return
    page = 1
    while True:
        payload = fetch_json(LOC, fo='json', c=100, sp=page, at='results,pagination')
        yield from payload['results']
        if not payload['pagination'].get('next'):
            break
        page += 1
        time.sleep(1)


def normalize_loc_export(payload):
    if isinstance(payload, list):
        yield from payload
        return
    if 'results' in payload:
        yield from payload['results']
        return
    # The Library's published geocoding study includes experimental coordinates.
    # Only take the original NPS coordinates, never generated_latlong.
    for record in payload.values():
        distance = record.get('distance')
        score = record.get('score')
        if (record.get('source') != 'NPS' or not record.get('latlong')
                or not isinstance(distance, (int, float)) or not 0 <= distance <= 1
                or not isinstance(score, (int, float)) or score < 80):
            continue
        parts = [piece.strip() for piece in record['title'].split(',')]
        state = parts[-1].upper()
        if len(parts) < 3 or state not in STATE_CODES:
            continue
        city = parts[-3] if re.search(r'county|parish|borough', parts[-2], re.I) else parts[-2]
        address = next((piece for piece in parts[1:-2] if re.match(r'^\d+[A-Za-z]?\s+', piece)), '')
        yield dict(id=f'https://www.loc.gov/item/{record["id"]}/', title=parts[0],
                   full_title=record['title'], state=state, city=city, address=address,
                   latlong=record['latlong'])


def loc_rows(records):
    for record in records:
        url = text(record.get('id') or record.get('url'))
        parsed = urlsplit(url)
        matched = re.fullmatch(r'/(?:item|pictures/item)/([a-z0-9]+)/?', parsed.path, re.I)
        name = text(record.get('title'))
        places = record.get('location') or record.get('locations') or []
        if isinstance(places, str):
            places = [places]
        state = next((STATES[place.casefold()] for place in places if isinstance(place, str) and place.casefold() in STATES), None)
        state = state or text(record.get('state')).upper()
        city = text(record.get('city'))
        name = name.split(', ')[0] if not city else name
        coord = record.get('latlong') or record.get('latitude / longitude')

        try:
            if isinstance(coord, str):
                lat, lng = map(float, coord.split(','))
            elif isinstance(coord, list) and len(coord) == 2:
                lat, lng = map(float, coord)
            elif isinstance(coord, list) and len(coord) == 1:
                lat, lng = map(float, coord[0].split(','))
            elif isinstance(coord, dict):
                lat, lng = float(coord['lat']), float(coord['lon'])
            else:
                lat, lng = float(record['lat']), float(record['lng'])
            coords = point(lat, lng)
        except (ValueError, TypeError, KeyError):
            coords = None
        if (parsed.hostname not in {'www.loc.gov', 'loc.gov'} or not matched or not name or state not in STATE_CODES
                or not coords or SENSITIVE.search(text(record.get('full_title')) or name) or record.get('unrestricted') is False
                or record.get('access_restricted') is True):
            continue
        yield dict(id=f'loc-{matched[1]}', source='loc', name=name, city=city, state=state, coords=coords,
                   address=text(record.get('address')), kind='surveyed property', date='', dateType='', status='', aliases=[text(record.get('full_title'))] if record.get('full_title') else [],
                   url=f'https://www.loc.gov/item/{matched[1]}/')


def cache_or_fetch(cache, name, getter, offline, reuse=False):
    path = cache / f'{name}.json'
    if offline or (reuse and path.is_file()):
        return json.loads(path.read_text())
    rows = getter()
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(rows, ensure_ascii=False))
    temporary.replace(path)
    return rows


def chance_of_match(record, other):
    lat, lng = record['coords']
    other_lat, other_lng = other['coords']
    distance = math.hypot((lat - other_lat) * 111_000, (lng - other_lng) * 111_000 * math.cos(math.radians(lat)))
    if (distance <= 75 and record['address'] and key(record['address']) == key(other['address'])
            and (record['kind'] == other['kind'] or {record['kind'], other['kind']} <= {'building', 'structure', 'surveyed property'}
                 and 'surveyed property' in {record['kind'], other['kind']})):
        return 'address'
    if distance <= 250:
        return 'review'
    return None


def build(records, output, report_path, source_stats):
    records = sorted(records, key=lambda r: (list(SOURCE_LABELS).index(r['source']), r['id']))
    groups, review, names, assigned = defaultdict(list), set(), defaultdict(list), {}
    for record in records:
        rid = record['id']
        if rid in assigned:
            if record['coords'] != assigned[rid]['coords']:
                review.add((rid, rid, 'source ID has multiple point locations'))
            continue
        keys = {(record['state'], key(name)) for name in [record['name'], *record['aliases']] if key(name)}
        potential = {other['id']: other for name in keys for other in names[name] if other['source'] != record['source']}
        exact = [other for other in potential.values() if chance_of_match(record, other) == 'address']
        exact_ids = {other['site_id'] for other in exact}
        site_id = exact_ids.pop() if len(exact_ids) == 1 else rid
        for other in potential.values():
            if other['site_id'] != site_id and chance_of_match(record, other):
                review.add((rid, other['id'], 'similar name near another source'))
        record['site_id'] = site_id
        groups[site_id].append(record)
        assigned[rid] = record
        for name in keys:
            names[name].append(record)

    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        staged = Path(temp) / 'snapshot.sqlite'
        with sqlite3.connect(staged) as db:
            db.executescript("""
                CREATE TABLE sites (id TEXT UNIQUE NOT NULL, name TEXT NOT NULL, city TEXT NOT NULL,
                    state TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, kind TEXT NOT NULL,
                    status TEXT NOT NULL, date TEXT NOT NULL, date_type TEXT NOT NULL);
                CREATE TABLE sources (id TEXT PRIMARY KEY, site_id TEXT NOT NULL, source TEXT NOT NULL,
                    url TEXT NOT NULL, date TEXT NOT NULL, date_type TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL);
                CREATE INDEX sources_site ON sources(site_id);
                CREATE VIRTUAL TABLE spatial USING rtree(rowid, west, east, south, north);
                CREATE VIRTUAL TABLE search USING fts5(name, terms, content='', tokenize='unicode61 remove_diacritics 2');
                CREATE TABLE metadata (json TEXT NOT NULL);
            """)
            for site_id, linked in groups.items():
                first = linked[0]
                lat, lng = first['coords']
                status = next((row['status'] for row in linked if row['status']), '')
                dated = next((row for row in linked if row['dateType'] == 'Construction' and row['date']), first)
                rowid = db.execute('INSERT INTO sites VALUES (?,?,?,?,?,?,?,?,?,?)',
                    (site_id, first['name'], first['city'], first['state'], lat, lng, first['kind'], status,
                     dated['date'], dated['dateType'])).lastrowid
                db.execute('INSERT INTO spatial VALUES (?,?,?,?,?)', (rowid, lng, lng, lat, lat))
                terms = ' '.join([first['city'], first['state'], STATE_CODES[first['state']], status,
                    *[val for row in linked for val in [row['name'], row['address'], row['kind'], row['date'], row['dateType'], SOURCE_LABELS[row['source']], *row['aliases'], *row.get('terms', [])]]])
                db.execute('INSERT INTO search (rowid,name,terms) VALUES (?,?,?)', (rowid, first['name'], terms))
                db.executemany('INSERT INTO sources VALUES (?,?,?,?,?,?,?,?)', [
                    (row['id'], site_id, row['source'], row['url'], row['date'], row['dateType'], row['status'], row['name']) for row in linked])
            counts = Counter(record['source'] for record in assigned.values())
            metadata = dict(sites=len(groups), sources={name: dict(source_stats[name], label=SOURCE_LABELS[name], imported=counts[name])
                for name in SOURCE_LABELS}, states=dict(sorted(Counter(records[0]['state'] for records in groups.values()).items())),
                stateInventories={state: {'status': 'imported' if counts[source] else 'pending',
                    'records': counts[source]} for state in STATE_CODES if state != 'DC'
                    for source in ['macris' if state == 'MA' else STATE_INVENTORIES.get(state, {}).get('source')]},
                reviewCandidates=len(review), locationsWithMultipleSources=sum(len(group) > 1 for group in groups.values()))
            db.execute('INSERT INTO metadata VALUES (?)', (json.dumps(metadata, sort_keys=True),))
            db.execute("INSERT INTO search(search) VALUES ('optimize')")
            if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
                raise ValueError('SQLite integrity check failed')
        if report_path:
            with report_path.open('w', newline='') as report:
                writer = csv.writer(report)
                writer.writerow(['source_id', 'candidate_source_id', 'reason'])
                writer.writerows(sorted(review))
        if output.suffix == '.gz':
            compressed = staged.with_suffix('.sqlite.gz')
            with staged.open('rb') as original, compressed.open('wb') as target:
                with gzip.GzipFile(filename='', mode='wb', fileobj=target, mtime=0, compresslevel=6) as packed:
                    copyfileobj(original, packed)
            staged = compressed
        os.replace(staged, output)
    print(json.dumps(metadata, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'catalog' / 'snapshot.sqlite.gz')
    parser.add_argument('--cache', type=Path, default=ROOT / '.catalog-cache')
    parser.add_argument('--offline', action='store_true', help='rebuild from previously downloaded inputs')
    parser.add_argument('--reuse-cache', action='store_true', help='reuse available inputs and download missing sources')
    parser.add_argument('--mass-zip', type=Path, help='use an existing official MassGIS geodatabase ZIP')
    parser.add_argument('--loc-live', action='store_true', help='refresh from the Library collection API instead of the published geocoding export')
    parser.add_argument('--loc-json', type=Path, help='use public LOC JSON records instead of downloading the collection')
    parser.add_argument('--allow-missing-loc', action='store_true', help='allow a clearly labeled snapshot when the survey feed is unavailable')
    parser.add_argument('--review', type=Path, help='write candidate duplicate pairs as a CSV')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    nps = cache_or_fetch(args.cache, 'nrhp', lambda: arcgis(NPS, "STATUS='Listed'",
        'NRIS_Refnum,RESNAME,Address,City,County,State,ResType,CertDate,CONSTRANT'), args.offline, args.reuse_cache)
    ma = cache_or_fetch(args.cache, 'macris', lambda: mass_features(args.mass_zip),
                        args.offline and not args.mass_zip, args.reuse_cache and not args.mass_zip)
    loc_mode = 'input' if args.loc_json else 'live' if args.loc_live else 'export'
    loc_status = {'input': 'provided public records', 'live': 'collection API',
                  'export': 'published Library export, original NPS points within 1 km of comparison coordinates'}[loc_mode]
    def survey_download():
        if loc_mode == 'export':
            return list(normalize_loc_export(fetch_json(LOC_EXPORT)))
        return list(loc_records(args.loc_json))
    try:
        surveys = cache_or_fetch(args.cache, f'loc-{loc_mode}-v2', survey_download,
                                 args.offline and not args.loc_json, args.reuse_cache and not args.loc_json)
    except (HTTPError, URLError, OSError) as error:
        if not args.allow_missing_loc or args.loc_json:
            raise
        print(f'Library of Congress unavailable: {error}', file=sys.stderr)
        surveys, loc_status = [], 'unavailable'
    items = [*nps_rows(nps), *mass_rows(ma), *loc_rows(surveys)]
    coverage = {row['state'] for row in items if row['source'] == 'nrhp'}
    if coverage != set(STATE_CODES) or not any(row['source'] == 'macris' for row in items):
        raise ValueError(f'Incomplete snapshot; missing jurisdictions: {sorted(set(STATE_CODES) - coverage)}')
    if not any(row['source'] == 'loc' for row in items) and not args.allow_missing_loc:
        raise ValueError('No Library of Congress records with usable map coordinates')
    stats = {'nrhp': {'status': 'public point inventory', 'read': len(nps)},
             'macris': {'status': 'public building and structure inventory', 'read': len(ma)},
             'loc': {'status': loc_status, 'read': len(surveys)}}
    def load_state(entry):
        state, config = entry
        source = config['source']
        features = cache_or_fetch(args.cache, source, lambda: state_marker_features(config),
                                  args.offline, args.reuse_cache)
        imported = list(state_marker_rows(state, config, features))
        if not imported:
            raise ValueError(f'No valid public marker locations for {state}')
        return source, imported, len(features)
    with ThreadPoolExecutor(max_workers=len(STATE_INVENTORIES)) as workers:
        for source, imported, read in workers.map(load_state, STATE_INVENTORIES.items()):
            items.extend(imported)
            stats[source] = {'status': 'public historical marker inventory', 'read': read}
    build(items, args.output, args.review, stats)


if __name__ == '__main__':
    main()
