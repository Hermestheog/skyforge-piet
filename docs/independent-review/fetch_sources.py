"""Download the upstream files this review relies on and check every hash.

    python -I docs/independent-review/fetch_sources.py            # verify against sources.json
    python -I docs/independent-review/fetch_sources.py --record   # (maintainer) rewrite hashes

Files go to .work/independent-review/, which Git ignores. Nothing is taken from
this repository's vendor/ folder: verify_*.py/.mjs compare vendor/ with these.
"""
import hashlib, io, json, pathlib, sys, urllib.request, zipfile

here = pathlib.Path(__file__).resolve().parent
dest = here.parents[1] / '.work' / 'independent-review'
manifest = here / 'sources.json'
spec = json.loads(manifest.read_text('utf8'))
record, failed = '--record' in sys.argv, False

for item in spec['files']:
    target = dest / item['path']
    if target.exists():
        data = target.read_bytes()
    else:
        req = urllib.request.Request(item['url'], headers={'User-Agent': 'Mozilla/5.0 (generic client)'})
        data = urllib.request.urlopen(req, timeout=120).read()
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    digest = hashlib.sha256(data).hexdigest()
    if record:
        item['sha256'], item['bytes'] = digest, len(data)
    ok = digest == item.get('sha256')
    failed |= not ok
    print('ok  ' if ok else 'FAIL', digest[:16], item['path'])
    if ok and item['path'].endswith('.zip'):
        root = (dest / item['path']).with_suffix('')
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for name in item['extract']:
                out = root / name
                assert root in out.resolve().parents
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(z.read(name))
                print('     extracted', name)
if record:
    manifest.write_text(json.dumps(spec, indent=2) + '\n', 'utf8', newline='\n')
sys.exit(failed)
