"""Leaf offsets for contents rows that build.py could not map to a leaf.

  python3 scripts/back-issues/leaf_offsets.py

ia_pages.py keeps a folio only when a leaf within three agrees on its offset,
which drops issues whose OCR is too sparse for that (most of 1923-24 Weird
Tales). Here every folio in a running head or foot votes for one offset
(leaf - printed page) for the whole issue; an offset backed by at least two
folios and by most of the votes is kept, unless the rows build.py did map
in that issue mostly disagree with it. The issue page adds it to a row's
printed page when the row has no leaf.

Writes app/lab/back-issues/data/leaf-offsets.json: { issueId: offset }.

Also writes app/lab/back-issues/data/reader-offsets.json, the same offset for
every issue the paper reader opens (tier A with leaves), from the folio vote
above or else from the issue's page map and mapped contents rows. The reader
pairs spreads by it (even printed pages on the left) and labels pages with
printed numbers.
"""
import collections, json, os, re, concurrent.futures as cf
from common import CACHE, ROOT, runs, tier_of
from ia_fetch import dl, find, get, meta
from ia_pages import djvu_rows

DETAILS = os.path.join(ROOT, 'app/lab/back-issues/data/details')
OUT = os.path.join(ROOT, 'app/lab/back-issues/data/leaf-offsets.json')
READER = os.path.join(ROOT, 'app/lab/back-issues/data/reader-offsets.json')


def missing():
    for f in sorted(os.listdir(DETAILS)):
        for iid, d in json.load(open(os.path.join(DETAILS, f))).items():
            rows = [c for c in d.get('contents', []) if str(c.get('page', '')).isdigit()]
            if any(c.get('leaf') is None for c in rows):
                yield iid, [c['leaf'] - int(c['page']) for c in rows if c.get('leaf') is not None]


def agrees(o, known):
    """The rows build.py did map, if any, mostly sit at the same offset."""
    return not known or 2 * sum(k == o for k in known) >= len(known)


def rows(iid):
    for kind in ('meta', 'djvu'):
        os.makedirs(f'{CACHE}/{kind}', exist_ok=True)
    get(f'https://archive.org/metadata/{iid}', f'{CACHE}/meta/{iid}.json')
    name = find(meta(iid), '_djvu.xml')
    if not name or not dl(iid, name, f'{CACHE}/djvu/{iid}.xml'):
        return None
    return djvu_rows(iid)


def offset(pages):
    votes = collections.Counter()
    for leaf, page in enumerate(pages or []):
        for y, text, *_ in page:
            if (y < 0.09 or y > 0.9) and re.fullmatch(r'\d{1,3}', text.strip()):
                votes[leaf - int(text)] += 1
    if not votes:
        return None
    best, n = votes.most_common(1)[0]
    return best if n >= 2 and n * 2 > sum(votes.values()) else None


def mapped(d):
    """leaf - printed page for every page the pipeline mapped."""
    pairs = [(int(p), l) for p, l in (d.get('pageMap') or {}).items() if str(p).isdigit()]
    pairs += [(int(c['page']), c['leaf']) for c in d.get('contents', [])
              if c.get('leaf') is not None and str(c.get('page', '')).isdigit()]
    return [l - p for p, l in pairs]


def majority(known):
    if not known:
        return None
    best, n = collections.Counter(known).most_common(1)[0]
    return best if n >= 2 and n * 2 > len(known) else None


def reader_offsets(folio):
    details = {}
    for f in sorted(os.listdir(DETAILS)):
        details.update(json.load(open(os.path.join(DETAILS, f))))
    out = {}
    for run in runs()['runs']:
        for issue in run['issues']:
            iid = issue['id']
            if tier_of(iid) != 'A' or not issue.get('leaves'):
                continue
            o = folio.get(iid)
            if o is None:
                o = majority(mapped(details.get(iid, {})))
            if o is not None:
                out[iid] = o
    return out


def write(path, data):
    json.dump(data, open(path, 'w'), indent=0, sort_keys=True)
    open(path, 'a').write('\n')


def main():
    todo = dict(missing())
    ids = list(todo)
    with cf.ThreadPoolExecutor(6) as pool:
        found = dict(zip(ids, pool.map(lambda i: offset(rows(i)), ids)))
    out = {i: o for i, o in sorted(found.items()) if o is not None and agrees(o, todo[i])}
    write(OUT, out)
    print(f'{len(out)} of {len(ids)} issues with unmapped rows got an offset')
    reader = reader_offsets(out)
    write(READER, reader)
    print(f'{len(reader)} paper-reader issues have an offset')


if __name__ == '__main__':
    main()
