"""Politely fetch and cache Internet Archive files for every Back Issues item.

  python3 scripts/back-issues/ia_fetch.py [kinds...]   kinds: meta pn st man djvu

Cache: $BI_CACHE (default ~/.capy/work/bi). Already-cached files are skipped.
meta: /metadata/<id> JSON. pn: <file>_page_numbers.json. st: hOCR search text
+ page index (per-leaf OCR text). man: IIIF v3 manifest (tier A only). djvu:
djvu.xml (only for items without a page_numbers file, used for page maps).
"""
import json, os, sys, time, urllib.request, urllib.parse, concurrent.futures as cf
from common import CACHE, all_issues, tier_of

UA = {'User-Agent': 'BackIssuesLab/0.2 (+https://mislavjc.com; build script)'}

def get(url, path, binary=False):
    if os.path.exists(path):
        return True
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                data = r.read()
            tmp = path + '.part'
            open(tmp, 'wb').write(data)
            os.replace(tmp, path)
            return True
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                open(path + '.missing', 'w').write(str(e.code))
                return False
            time.sleep(3 * (a + 1))
        except Exception:
            time.sleep(3 * (a + 1))
    return False

def meta(i):
    p = f'{CACHE}/meta/{i}.json'
    return json.load(open(p)) if os.path.exists(p) else None

def find(m, suffix):
    for f in (m or {}).get('files', []):
        if f['name'].endswith(suffix):
            return f['name']

def dl(i, name, path):
    if os.path.exists(path + '.missing'):
        return False
    return get(f'https://archive.org/download/{i}/{urllib.parse.quote(name)}', path)

def work(kind, i):
    if kind == 'meta':
        return get(f'https://archive.org/metadata/{i}', f'{CACHE}/meta/{i}.json')
    m = meta(i)
    if kind == 'pn':
        n = find(m, '_page_numbers.json')
        return n and dl(i, n, f'{CACHE}/pn/{i}.json')
    if kind == 'st':
        a = find(m, '_hocr_searchtext.txt.gz'); b = find(m, '_hocr_pageindex.json.gz')
        return a and b and dl(i, a, f'{CACHE}/st/{i}.txt.gz') and dl(i, b, f'{CACHE}/st/{i}.idx.gz')
    if kind == 'man':
        return get(f'https://iiif.archive.org/iiif/3/{i}/manifest.json', f'{CACHE}/man/{i}.json')
    if kind == 'djvu':
        n = find(m, '_djvu.xml')
        return n and dl(i, n, f'{CACHE}/djvu/{i}.xml')

if __name__ == '__main__':
    kinds = sys.argv[1:] or ['meta', 'pn', 'st', 'man']
    issues = all_issues()
    for kind in kinds:
        os.makedirs(f'{CACHE}/{kind}', exist_ok=True)
        ids = [i['id'] for r, i in issues if kind != 'man' or tier_of(i['id']) == 'A']
        if kind == 'djvu':
            ids = [x for x in ids if tier_of(x) == 'A' or not os.path.exists(f'{CACHE}/pn/{x}.json')]
            ids.sort(key=lambda x: tier_of(x) != 'A')
        with cf.ThreadPoolExecutor(6) as ex:
            ok = sum(1 for x in ex.map(lambda i: work(kind, i), ids) if x)
        print(kind, ok, '/', len(ids), flush=True)
