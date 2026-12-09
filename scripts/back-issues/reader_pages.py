"""What the paper reader needs to open any issue, from archive.org's IIIF.

  python3 scripts/back-issues/reader_pages.py

For every issue: the IIIF v3 manifest gives the leaf count and the median
page aspect, and one tiny probe of leaf 1 through the IIIF image server checks
that pages actually stream (lending-restricted items refuse it). The printed
page offset (leaf - printed page) comes from leaf_offsets.py's folio vote, or
else from the issue's page map and mapped contents rows.

Pages are never copied: the reader streams them from iiif.archive.org in the
browser. This only records their count, shape and numbering.

Writes app/lab/back-issues/data/reader-pages.json:
  { issueId: [leaves, pageAspect, offset | null] }
Issues missing from it open archive.org's own embedded reader instead.
"""
import json, os, urllib.parse, urllib.request, concurrent.futures as cf
from common import CACHE, ROOT, all_issues
from ia_fetch import UA, get
from ia_pages import manifest
from leaf_offsets import DETAILS, OUT as FOLIO, majority, mapped, write

READER = os.path.join(ROOT, 'app/lab/back-issues/data/reader-pages.json')


def streams(iid):
    """Leaf 1 comes back from the IIIF image server, cached as a marker file."""
    mark = f'{CACHE}/probe/{iid}'
    if os.path.exists(mark):
        return open(mark).read() == 'ok'
    url = f'https://iiif.archive.org/iiif/{urllib.parse.quote(iid)}$1/full/32,/0/default.jpg'
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            ok = r.status == 200 and r.headers.get('content-type', '').startswith('image/')
    except Exception:
        ok = False
    open(mark, 'w').write('ok' if ok else 'no')
    return ok


def entry(iid):
    os.makedirs(f'{CACHE}/man', exist_ok=True)
    os.makedirs(f'{CACHE}/probe', exist_ok=True)
    get(f'https://iiif.archive.org/iiif/3/{iid}/manifest.json', f'{CACHE}/man/{iid}.json')
    m = manifest(iid)
    if not m or m['leaves'] < 2 or not streams(iid):
        return None
    return m


def main():
    ids = [i['id'] for _, i in all_issues()]
    with cf.ThreadPoolExecutor(12) as pool:
        found = dict(zip(ids, pool.map(entry, ids)))
    details = {}
    for f in sorted(os.listdir(DETAILS)):
        details.update(json.load(open(os.path.join(DETAILS, f))))
    folio = json.load(open(FOLIO)) if os.path.exists(FOLIO) else {}
    out = {}
    for iid in ids:
        m = found[iid]
        if not m:
            continue
        o = folio.get(iid)
        if o is None:
            o = majority(mapped(details.get(iid, {})))
        out[iid] = [m['leaves'], m['pageAspect'] or 0.7, o]
    write(READER, out)
    missing = [i for i in ids if i not in out]
    print(f'{len(out)} of {len(ids)} issues stream; {sum(v[2] is not None for v in out.values())} with a page offset')
    if missing:
        print('embed only:', ' '.join(missing[:40]), '…' if len(missing) > 40 else '')


if __name__ == '__main__':
    main()
