"""Print a ranked private review queue. No catalog or manifest writes."""
import csv
import gzip
import pathlib
import shutil
import sqlite3
import sys
import tempfile

root = pathlib.Path(__file__).resolve().parents[1]
regions = {
    'Chicago': (-88.6, -87.1, 41.2, 42.4),
    'Kansas City': (-95.3, -93.9, 38.0, 39.7),
    'St. Louis': (-91.1, -89.3, 38.2, 39.2),
}
terms = ('courthouse', 'library', 'museum', 'bridge', 'station', 'depot', 'fieldhouse',
         'city hall', 'post office', 'water tower', 'school', 'exposition', 'memorial')
with tempfile.TemporaryDirectory() as scratch:
    catalog = pathlib.Path(scratch) / 'catalog.sqlite'
    with gzip.open(root / 'catalog/snapshot.sqlite.gz', 'rb') as src, catalog.open('wb') as dst:
        shutil.copyfileobj(src, dst)
    db = sqlite3.connect(catalog.as_uri() + '?mode=ro', uri=True)
    writer = csv.writer(sys.stdout)
    writer.writerow(('region', 'subject_matches', 'id', 'name', 'kind', 'catalog_date_type', 'catalog_date'))
    for region, (west, east, south, north) in regions.items():
        rows = db.execute("""SELECT id,name,kind,date_type,date FROM spatial
            JOIN sites ON sites.rowid=spatial.rowid
            WHERE west>=? AND east<=? AND south>=? AND north<=?
            AND kind IN ('building','structure','surveyed property')""", (west, east, south, north))
        ranked = [(sum(term in row[1].lower() for term in terms), *row) for row in rows]
        for score, *row in sorted(ranked, key=lambda hit: (-hit[0], hit[2], hit[1])):
            if score:
                writer.writerow((region, score, *row))
