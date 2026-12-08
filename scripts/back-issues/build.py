"""Build every Back Issues dataset from the caches (see README).

  python3 scripts/back-issues/build.py [--no-net]

Writes app/lab/back-issues/data/{runs,people,credits,people-detail}.json,
data/details/<run>.json and public/lab/back-issues/data/stories.json.
"""
import json, os, re, sys, unicodedata
from collections import defaultdict
from common import ROOT, CACHE, runs as load_runs, tier_of
from color import hue_bucket
import isfdb_issues, ia_pages, descriptions, wikidata
try:
    import ocr_toc
except ImportError:
    ocr_toc = None
try:
    import ads as ads_mod
except ImportError:
    ads_mod = None

NET = '--no-net' not in sys.argv
DATA = os.path.join(ROOT, 'app/lab/back-issues/data')
PUBLIC = os.path.join(ROOT, 'public/lab/back-issues/data')
SYN = 10_000_000

def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-') or 'person'

def dump(path, obj, pretty=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        if pretty:
            json.dump(obj, f, ensure_ascii=False, indent=2)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')

def strip_private(o):
    if isinstance(o, dict):
        return {k: strip_private(v) for k, v in o.items() if not k.startswith('_') and v is not None}
    if isinstance(o, list):
        return [strip_private(x) for x in o]
    return o

def main():
    R = load_runs()
    X = isfdb_issues.load()
    matched = isfdb_issues.match(X)
    details, authors = isfdb_issues.build(X, matched)
    names = {int(a[0]): isfdb_issues.clean(a[1]) for a in authors.values()}
    born = {int(a[0]): (a[2], a[3]) for a in authors.values()}
    syn = {}

    full_by_surname = defaultdict(set)
    for run in R['runs']:
        if run['slug'] != 'byte':
            continue
        for i in run['issues']:
            for e in descriptions.byte_contents(descriptions.meta(i['id']).get('description') or ''):
                for n in e.get('_names', []):
                    parts = n.replace('.', '').split()
                    if len(parts) >= 2:
                        full_by_surname[parts[-1].lower()].add(n)

    def synthetic(name):
        name = re.sub(r'\s+', ' ', name).strip()
        if len(name.split()) == 1 and len(full_by_surname.get(name.lower(), ())) == 1:
            name = next(iter(full_by_surname[name.lower()]))
        key = re.sub(r'[^a-z]', '', name.lower())
        if key not in syn:
            syn[key] = SYN + len(syn) + 1
            names[syn[key]] = name
        return syn[key]

    for run in R['runs']:
        for i in run['issues']:
            iid = i['id']
            m = descriptions.meta(iid)
            d = details.get(iid)
            if d is None:
                d = details[iid] = {'id': iid, 'editors': [], 'cover': [], 'contents': [], 'source': 'none'}
            if m.get('imagecount', '').isdigit():
                d['leaves'] = int(m['imagecount'])
            desc = m.get('description')
            if run['slug'] == 'byte' and desc:
                es = descriptions.byte_contents(desc)
                if es:
                    for e in es:
                        e['writers'] = [{'id': synthetic(n)} for n in e.pop('_names', [])]
                    d['contents'] = es; d['source'] = 'ia-description'
                else:
                    t = descriptions.byte_description(desc)
                    if t: d['description'] = t
            elif run['slug'] == 'worlds-of-if' and desc:
                t = descriptions.if_description(desc)
                if t: d['description'] = t
            es = None
            if not d['contents'] and ocr_toc and run['slug'] in ('arts-architecture', 'gradjevinar'):
                es = ocr_toc.contents(run['slug'], iid, d.get('leaves'), synthetic)
            elif not d['contents'] and ocr_toc and run['slug'] == 'byte':
                es, _ = ocr_toc.byte_rows(iid, d.get('leaves'), synthetic)
                if es:
                    es.sort(key=lambda e: int(e['page']))
            if es:
                d['contents'] = es; d['source'] = 'ocr'
                if es[0].get('_editor') and not d['editors']:
                    d['editors'] = [es[0]['_editor']]
            # printed page -> leaf
            pm = ia_pages.page_numbers(iid)
            if pm and d['contents']:
                d['pageMap'] = {k: v for k, v in pm.items()}
            for e in d['contents']:
                lf = ia_pages.leaf_for(pm, e.get('page'))
                if lf is not None and lf >= 0 and (not d.get('leaves') or lf < d['leaves']):
                    e['leaf'] = lf
            if not d.get('pages') and pm:
                nums = sorted(int(k) for k in pm if k.isdigit())
                if nums: d['pages'] = f'{nums[0]}–{nums[-1]}'
            # issue row extras
            t = tier_of(iid)
            i['t'] = t
            i['h'] = hue_bucket(i['p'], i['c'])
            if d.get('vol'):
                i['v'] = d['vol']
            if t == 'A':
                man = ia_pages.manifest(iid)
                if man:
                    i['leaves'] = man['leaves']
                    if man['pageAspect']: i['pageAspect'] = man['pageAspect']
                    d['leaves'] = man['leaves']
            else:
                i.pop('leaves', None); i.pop('pageAspect', None)
            if t == 'A' and ads_mod:
                a = ads_mod.pick(iid, d)
                if a: d['ads'] = a

    # serials across issues
    parts = defaultdict(list)
    order = {i['id']: (i['y'], i['m']) for run in R['runs'] for i in run['issues']}
    for iid, d in details.items():
        for e in d['contents']:
            if e.get('_serial'):
                parts[(e['_serial'], re.sub(r'[^a-z0-9]', '', e['title'].lower()))].append((order.get(iid), iid, e.get('part') or '', e))
    for sid, ps in parts.items():
        ps.sort(key=lambda x: x[0] or (0, 0))
        title = ps[0][3]['title']
        lst = []
        for _, iid, part, _ in ps:
            if not any(p['id'] == iid for p in lst):
                lst.append({'id': iid, 'part': part})
        for _, iid, _, e in ps:
            ser = details[iid].setdefault('serials', [])
            if not any(s.get('_sid') == sid for s in ser):
                ser.append({'title': title, 'parts': lst, '_sid': sid})

    # credits and people
    credits = {}
    pdesc = defaultdict(lambda: defaultdict(list))
    roles_by = defaultdict(lambda: defaultdict(set))
    minor = defaultdict(lambda: defaultdict(set))
    def add(pid, role, iid, what, small=False):
        (minor if small else roles_by)[pid][role].add(iid)
        if what not in pdesc[pid][iid]:
            pdesc[pid][iid].append(what)
    for iid, d in details.items():
        c = defaultdict(list)
        def put(role, r, what, small=False):
            if not small and r['id'] not in c[role]: c[role].append(r['id'])
            add(r['id'], role, iid, what, small)
        for r in d['editors']: put('editor', r, 'editor')
        for r in d['cover']: put('cover', r, 'cover')
        for e in d['contents']:
            for r in e['writers']: put('writer', r, e['title'], e.get('type') == 'letters')
            for r in e['artists']: put('artist', r, e['title'] + ' (illustration)')
        for r in d.get('_art', []): put('artist', r, 'interior art')
        if c: credits[iid] = dict(c)

    ids = sorted(roles_by)
    total = {p: len(set().union(*roles_by[p].values())) for p in ids}
    minor_ids = sorted(set(minor) - set(roles_by))
    ids.sort(key=lambda p: (-total[p], names.get(p, '')))
    slugs, people = {}, []
    for p in ids:
        s = base = slugify(names.get(p, str(p)))
        k = 2
        while s in slugs.values():
            s = f'{base}-{k}'; k += 1
        slugs[p] = s
        people.append({'id': p, 'slug': s, 'name': names.get(p, str(p)),
                       'n': {r: len(v) for r, v in roles_by[p].items()}, 'total': total[p]})

    for p in minor_ids:
        s = base = slugify(names.get(p, str(p)))
        k = 2
        while s in slugs.values():
            s = f'{base}-{k}'; k += 1
        slugs[p] = s
    isf = [p for p in ids if p < SYN]
    wd = wikidata.sparql(isf) if NET else (json.load(open(f'{CACHE}/wikidata.json')) if os.path.exists(f'{CACHE}/wikidata.json') else {})
    detail = {}
    for p in ids + minor_ids:
        pd = {'id': p, 'name': names.get(p, str(p)), 'slug': slugs[p], 'credits': dict(pdesc[p])}
        if p in minor_ids:
            pd['minor'] = True
        if p < SYN:
            pd['isfdb'] = p
        if p < SYN and p not in minor_ids:
            b, dd = born.get(p, (None, None))
            if b and not b.startswith('0000'): pd['born'] = b.replace('-00', '')
            if dd and not dd.startswith('0000'): pd['died'] = dd.replace('-00', '')
            w = wd.get(str(p))
            if w:
                pd['wikidata'] = w['wikidata']
                if w.get('article'): pd['wikipedia'] = w['article']
                if w.get('born') and 'born' not in pd: pd['born'] = w['born']
                if w.get('died') and 'died' not in pd: pd['died'] = w['died']
                summ = w.get('desc')
                if (not summ or len(summ) < 12) and w.get('article') and NET:
                    ex = wikidata.summary(w['article'])
                    m = re.match(r'(.+?[a-z0-9\)]\.)(\s|$)', ex)
                    summ = m.group(1) if m else (ex or summ)
                if summ: pd['summary'] = summ[0].upper() + summ[1:]
        detail[p] = pd

    # stories
    stories = []
    for run in R['runs']:
        for i in run['issues']:
            for e in details[i['id']]['contents']:
                if e['title'] and e.get('type') not in ('letters',):
                    stories.append([e['title'], i['id'], [r['id'] for r in e['writers'] + e['artists']]])

    # write
    by_run = {}
    for run in R['runs']:
        by_run[run['slug']] = {i['id']: strip_private(details[i['id']]) for i in run['issues']}
        dump(os.path.join(DATA, 'details', run['slug'] + '.json'), by_run[run['slug']])
    R['generated'] = __import__('datetime').date.today().isoformat()
    R['credit'] = 'Contents and credits: ISFDB, CC BY 4.0'
    dump(os.path.join(DATA, 'runs.json'), R, pretty=True)
    dump(os.path.join(DATA, 'people.json'), people)
    dump(os.path.join(DATA, 'credits.json'), credits)
    dump(os.path.join(DATA, 'people-detail.json'), {str(k): strip_private(v) for k, v in detail.items()})
    dump(os.path.join(PUBLIC, 'stories.json'), stories)

    # report
    print('run issues contents entries withLeaf tierA readable')
    for run in R['runs']:
        ds = [details[i['id']] for i in run['issues']]
        ent = [e for d in ds for e in d['contents']]
        print(run['slug'], len(ds), sum(1 for d in ds if d['contents']), len(ent), sum(1 for e in ent if 'leaf' in e),
              sum(1 for i in run['issues'] if i['t'] == 'A'), sum(1 for i in run['issues'] if i['t'] == 'A' and i.get('leaves')),
              dict(__import__('collections').Counter(d['source'] for d in ds)))
    print('people', len(people), 'isfdb', len(isf), 'wikidata', sum(1 for d in detail.values() if 'wikidata' in d),
          'enwiki', sum(1 for d in detail.values() if 'wikipedia' in d), 'summary', sum(1 for d in detail.values() if 'summary' in d))
    for f in ['runs.json', 'people.json', 'credits.json', 'people-detail.json']:
        print(f, os.path.getsize(os.path.join(DATA, f)))
    print('stories.json', os.path.getsize(os.path.join(PUBLIC, 'stories.json')), len(stories))
    for run in R['runs']:
        print('details', run['slug'], os.path.getsize(os.path.join(DATA, 'details', run['slug'] + '.json')))

if __name__ == '__main__':
    main()
