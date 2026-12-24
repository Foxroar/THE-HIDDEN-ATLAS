"""Verify one anonymous review deployment against its runnable ZIP in desktop Safari."""
import base64
import hashlib
import json
from pathlib import Path
import sys
import time
import urllib.request
from urllib.error import URLError

preview, sha, artifact, mode = sys.argv[1:]
if not preview.startswith('https://the-hidden-atlas-') or not preview.endswith('-foxroarstudios.vercel.app'):
    raise ValueError('Expected the Atlas review deployment')

def fetch(url):
    with urllib.request.urlopen(url, timeout=20) as response:
        return response.read()

for _ in range(45):
    try:
        if fetch(preview + '/COMMIT.txt').decode().strip() == sha:
            break
    except (URLError, TimeoutError):
        pass
    time.sleep(4)
else:
    raise RuntimeError('Anonymous review URL did not serve the expected commit')

root = Path(artifact)
assert (root / 'COMMIT.txt').read_text().strip() == sha
files = [path for path in root.rglob('*') if path.is_file()]
for path in files:
    url = preview + '/' + path.relative_to(root).as_posix()
    if hashlib.sha256(fetch(url)).digest() != hashlib.sha256(path.read_bytes()).digest():
        raise ValueError('Preview differs from ZIP at ' + str(path.relative_to(root)))
print(f'Anonymous preview matches {len(files)} ZIP files at {sha}', flush=True)

if mode == '--verify-only':
    sys.exit(0)

driver = 'http://127.0.0.1:4444'
def command(path, data=None, method=None):
    request = urllib.request.Request(driver + path, method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.load(response)['value']

session = command('/session', {'capabilities':{'alwaysMatch':{'browserName':'safari','pageLoadStrategy':'eager'}}})
sid = '/session/' + session['sessionId']
def js(source):
    return command(sid + '/execute/sync', {'script':source,'args':[]})

def click(selector):
    element = command(sid+'/element', {'using':'css selector','value':selector})
    command(sid+'/element/'+element['element-6066-11e4-a52e-4f735466cecf']+'/click', {})

try:
    command(sid+'/url', {'url':preview})
    for _ in range(20):
        if js("return !!document.querySelector('.cluster-count')"):
            break
        time.sleep(1)
    assert js("return document.title.includes('Hidden Atlas') && document.querySelector('#coverage').textContent.includes('reviewed')")
    assert js("return getComputedStyle(document.querySelector('#expand-view')).display === 'none'")
    Path(mode).write_bytes(base64.b64decode(command(sid+'/screenshot')))
    click('.cluster-count')
    assert js("return document.querySelector('#map-members').open && document.querySelectorAll('[data-member]').length > 1")
    click('[data-member]')
    assert js("return !!document.querySelector('#dossier h2')")
    card_id = js("return current.id")
    click('#bookmark')
    assert js("return JSON.parse(localStorage.getItem(notebookKey)).includes(current.id)")
    command(sid+'/refresh', {})
    # SafariDriver can stall on a pointer click immediately after a refresh while
    # third-party tiles finish loading. Activate the same notebook control in the DOM.
    js("document.querySelector('#saved').click()")
    assert js("return document.querySelector('#list .entry')?.dataset.id") == card_id
    print('Safari', session['capabilities'].get('browserVersion'), 'passed cluster, card and saved-notebook checks.')
finally:
    command(sid, method='DELETE')
