"""Match runs.json issues to ISFDB magazine pubs and turn each into an
IssueDetail draft (contents, credits, editors, cover artists)."""
import html, json, re
from common import CACHE, all_issues

PREFIXES = {
    'weird-tales': ['Weird Tales'],
    'amazing-stories': ['Amazing Stories', 'Amazing Science Fiction Stories', 'Amazing Science Fiction'],
    'worlds-of-if': ['If', 'Worlds of If'],
}
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
          'September', 'October', 'November', 'December']
WRITER = {'SHORTFICTION', 'SERIAL', 'NOVEL', 'POEM', 'ESSAY', 'NONFICTION', 'REVIEW', 'INTERVIEW', 'COLLECTION', 'ANTHOLOGY', 'CHAPBOOK', 'OMNIBUS'}
TYPE = {'SERIAL': 'serial', 'NOVEL': 'novel', 'POEM': 'poem', 'ESSAY': 'essay', 'NONFICTION': 'essay',
        'REVIEW': 'review', 'INTERVIEW': 'interview', 'INTERIORART': 'illustration'}
SKIP_NAMES = {'uncredited', 'unknown', 'Anonymous', '(unknown)', 'The Editor', 'The Editors', 'Editor', 'Editors'}

def clean(s):
    return html.unescape(s or '').strip()

def roman(n):
    out = ''
    for v, s in [(50, 'L'), (40, 'XL'), (10, 'X'), (9, 'IX'), (5, 'V'), (4, 'IV'), (1, 'I')]:
        while n >= v:
            out += s; n -= v
    return out

def pub_months(title, ymd):
    out = set()
    if ymd and ymd[5:7] != '00':
        out.add((int(ymd[:4]), int(ymd[5:7])))
    m = re.search(r', ((?:[A-Z][a-z]+[-/])?[A-Z][a-z]+) (\d{4})$', title)
    if m:
        names = re.split(r'[-/]', m.group(1)); y = int(m.group(2))
        idx = [MONTHS.index(n) + 1 for n in names if n in MONTHS]
        if idx:
            a, b = idx[0], idx[-1]
            rng = range(a, b + 1) if b >= a else list(range(a, 13)) + list(range(1, b + 1))
            out |= {(y, k) for k in rng}
    return out

def load():
    X = json.load(open(f'{CACHE}/isfdb.json'))
    X['notes_by'] = {r[0]: r[1] for r in X['notes']}
    X['web_by'] = {}
    for p, u in X['web']:
        X['web_by'].setdefault(p, []).append(u)
    return X

def match(X):
    cands = {}
    for pid, title, ymd, pages, price, note in X['pubs']:
        pre = title.split(', ')[0]
        if re.search(r'UK|\[UK|\(UK', title):
            continue
        for ym in pub_months(title, ymd):
            cands.setdefault((pre,) + ym, []).append(pid)
    by_id = {r[0]: r for r in X['pubs']}
    out = {}
    for slug, i in all_issues():
        if slug not in PREFIXES:
            continue
        c = []
        for p in PREFIXES[slug]:
            c += cands.get((p, i['y'], i['m']), [])
        if not c:
            continue
        def score(pid):
            r = by_id[pid]
            text = (X['notes_by'].get(r[5]) or '') + ' '.join(X['web_by'].get(pid, []))
            s = 0
            if i['id'] in text: s += 100
            elif re.search(r'archive\.org/details/' + re.escape(i['id'].split('_')[0]), text): s += 5
            canadian = (r[4] or '').startswith('C$')
            s += 10 if canadian == ('Canadian' in i['id']) else 0
            ym = (int(r[2][:4]), int(r[2][5:7])) if r[2] else None
            s += 3 if ym == (i['y'], i['m']) else 0
            return (s, -int(pid))
        out[i['id']] = max(c, key=score)
    return out

def build(X, matched):
    by_pub = {}
    for row in X['content']:
        by_pub.setdefault(row[0], []).append(row)
    parent = {r[0]: r for r in X['parents']}
    ca = {}
    for t, a in X['ca']:
        ca.setdefault(t, []).append(a)
    eds = {}
    for p, a in X['editors']:
        eds.setdefault(p, []).append(a)
    authors = {r[0]: r for r in X['authors']}
    series = {r[0]: clean(r[1]) for r in X['series']}
    pubs = {r[0]: r for r in X['pubs']}

    def refs(title_id, parent_id):
        printed = [a for a in ca.get(title_id, []) if clean(authors.get(a, [0, ''])[1]) not in SKIP_NAMES]
        if parent_id and parent_id != '0':
            canon = [a for a in ca.get(parent_id, []) if clean(authors.get(a, [0, ''])[1]) not in SKIP_NAMES]
            if canon and len(canon) == len(printed):
                return [{'id': int(c), **({'as': clean(authors[p][1])} if c != p and p in authors else {})} for c, p in zip(canon, printed)]
            if canon:
                return [{'id': int(c)} for c in canon]
        return [{'id': int(a)} for a in printed]

    details = {}
    for iid, pid in matched.items():
        rows = by_pub.get(pid, [])
        p = pubs[pid]
        note = clean(re.sub(r'<[^>]+>', ' ', X['notes_by'].get(p[5]) or ''))
        d = {'id': iid, 'isfdbPub': int(pid), 'source': 'isfdb', 'editors': [], 'cover': [], 'contents': []}
        if p[4]: d['price'] = clean(p[4])
        mv = re.search(r'Vol(?:ume|\.)?\s*([IVXL]+|\d+)[,.]?\s*(?:Numbers?|Nos?\.?|#)\s*(\d+)', note)
        if mv:
            vol = mv.group(1); vol = vol if not vol.isdigit() else roman(int(vol))
            d['vol'] = f'Vol {vol} · No {int(mv.group(2))}'
        mp = re.search(r'[Pp]age numbers? run from (\d+) to (\d+)', note)
        if mp: d['pages'] = f'{mp.group(1)}–{mp.group(2)}'
        if p[3] and p[3].isdigit(): d['_pagecount'] = int(p[3])
        ed_ids = []
        arts = []
        entries = []
        for _, page, tid, title, ttype, storylen, sid, snum, par, _c in rows:
            title = re.sub(r'\s*\([^()]*\b(1[89]|20)\d\d\)$', '', clean(title))
            page = clean(page)
            sortkey = page.split('|')[1] if '|' in page else page
            page = page.split('|')[0]
            if ttype == 'EDITOR':
                for r in refs(tid, par):
                    if r['id'] not in ed_ids: ed_ids.append(r['id']); d['editors'].append(r)
                continue
            if ttype in ('COVERART', 'BACKCOVERART'):
                if ttype == 'COVERART':
                    for r in refs(tid, par):
                        if r['id'] not in [x['id'] for x in d['cover']]: d['cover'].append(r)
                continue
            e = {'page': page or None, 'title': title, '_tid': int(tid), '_ttype': ttype, '_sort': sortkey}
            if ttype == 'SHORTFICTION':
                e['type'] = storylen or 'short story'
            elif ttype in TYPE:
                e['type'] = TYPE[ttype]
            people = refs(tid, par)
            if ttype == 'SERIAL':
                m = re.search(r'\s*\((Part \d+ of \d+|Conclusion|Part \d+)\)\s*$', title)
                if m:
                    e['part'] = m.group(1); e['title'] = title[:m.start()]
                pr = parent.get(par)
                e['_serial'] = int(par) if par and par != '0' else None
                e['series'] = series.get(pr[4]) if pr and pr[4] else e['title']
            elif sid and sid in series:
                e['series'] = series[sid]
            if ttype == 'INTERIORART':
                arts.append((e, people)); continue
            e['writers'] = people if ttype in WRITER else []
            e['artists'] = []
            entries.append(e)
        if not d['editors']:
            for a in eds.get(pid, []):
                if clean(authors.get(a, [0, ''])[1]) not in SKIP_NAMES:
                    d['editors'].append({'id': int(a)})
        norm = lambda t: re.sub(r'[^a-z0-9]', '', re.sub(r'\(.*?\)|\[.*?\]', '', t.lower()))
        for a, people in arts:
            key = norm(a['title'])
            hit = next((e for e in entries if key and norm(e['title']) == key), None) or \
                  next((e for e in entries if key and (norm(e['title']).startswith(key) or key.startswith(norm(e['title'])) and len(norm(e['title'])) > 6)), None) or \
                  next((e for e in entries if key and e.get('series') and norm(e['series']).endswith(key) or key.endswith(norm(e.get('series') or '#'))), None) or \
                  next((e for e in entries if a['page'] and e['page'] == a['page'] and e['_ttype'] != 'ESSAY'), None)
            if hit:
                for r in people:
                    if r['id'] not in [x['id'] for x in hit['artists']]: hit['artists'].append(r)
            elif re.match(r'(Weird Tales|Amazing|If|Worlds of If)\b.*\d{4}$', a['title']) or not key:
                d.setdefault('_art', []).extend(people)
            else:
                a['writers'] = []; a['artists'] = people; entries.append(a)
        letters = [e for e in entries if e['_ttype'] == 'ESSAY' and re.fullmatch(r'Letters?', e['title'])]
        if len(letters) > 1 or letters:
            first = min(letters, key=lambda e: float(e['_sort']) if re.fullmatch(r'[\d.]+', e['_sort'] or '') else 1e9)
            ws = []
            for e in letters:
                for r in e['writers']:
                    if r['id'] not in [x['id'] for x in ws]: ws.append(r)
            first.update(title='Letters', type='letters', writers=ws)
            entries = [e for e in entries if e not in letters or e is first]
        def pkey(e):
            pg = e['_sort'] or ''
            if re.fullmatch(r'\d+(\.\d+)?', pg): return (1, float(pg))
            if pg.isdigit(): return (1, int(pg))
            if pg in ('fc', 'ifc'): return (0, 0)
            if re.fullmatch(r'[ivxl]+', pg): return (0, 1)
            if pg in ('ibc', 'bc'): return (2, 0)
            return (1, 10**6)
        entries.sort(key=pkey)
        d['contents'] = entries
        details[iid] = d
    return details, authors

if __name__ == '__main__':
    X = load(); m = match(X); d, _ = build(X, m)
    print(len(m), sum(len(x['contents']) for x in d.values()))
    import sys
    if len(sys.argv) > 1: print(json.dumps(d[sys.argv[1]], indent=1, ensure_ascii=False)[:6000])
