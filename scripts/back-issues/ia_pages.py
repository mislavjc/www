"""Per-item Internet Archive page data from the cache: printed page -> leaf
maps (from _page_numbers.json) and per-leaf OCR text (hOCR search text)."""
import gzip, json, os, re
from common import CACHE

def page_numbers(iid):
    """Printed page -> leaf (0-based n-index), or {} when IA has no usable map."""
    p = f'{CACHE}/pn/{iid}.json'
    if not os.path.exists(p):
        rows = djvu_rows(iid)
        return detect_page_map(rows) if rows else {}
    try:
        d = json.load(open(p))
    except Exception:
        return {}
    if (d.get('confidence') or 0) < 50:
        return {}
    det = {}
    for i, x in enumerate(d.get('pages', [])):
        n = str(x.get('pageNumber') or '').strip()
        if n:
            det[i] = n
    # keep numeric detections that agree with a neighbour's offset
    good = {}
    for i, n in det.items():
        if not n.isdigit():
            continue
        if any(j != i and abs(j - i) <= 3 and det.get(j, '').isdigit() and int(det[j]) - j == int(n) - i for j in det):
            good[i] = n
    out = {}
    for i, n in sorted(good.items()):
        out.setdefault(n, i)
    return out

def leaf_for(pm, page):
    if not page or not pm:
        return None
    if page in pm:
        return pm[page]
    if not page.isdigit():
        return None
    p = int(page)
    nums = sorted((int(k), v) for k, v in pm.items() if k.isdigit())
    below = [x for x in nums if x[0] < p]
    above = [x for x in nums if x[0] > p]
    if below and above and below[-1][1] - below[-1][0] == above[0][1] - above[0][0]:
        return below[-1][1] + (p - below[-1][0])
    best = min(nums, key=lambda kv: abs(kv[0] - p)) if nums else None
    if not best or abs(best[0] - p) > 6:
        return None
    return best[1] + (p - best[0])

def leaf_texts(iid):
    """List of OCR text per leaf, or None."""
    a, b = f'{CACHE}/st/{iid}.txt.gz', f'{CACHE}/st/{iid}.idx.gz'
    if not (os.path.exists(a) and os.path.exists(b)):
        rows = djvu_rows(iid)
        return ['\n'.join(r[1] for r in pg) for pg in rows] if rows else None
    try:
        txt = gzip.open(a).read().decode('utf-8', 'replace')
        idx = json.loads(gzip.open(b).read())
    except Exception:
        return None
    return [txt[s:e] for s, e, *_ in idx]

def manifest(iid):
    p = f'{CACHE}/man/{iid}.json'
    if not os.path.exists(p):
        return None
    try:
        m = json.load(open(p))
    except Exception:
        return None
    canv = m.get('items', [])
    if not canv:
        return None
    asp = sorted(c['width'] / c['height'] for c in canv if c.get('width') and c.get('height'))
    return {'leaves': len(canv), 'pageAspect': round(asp[len(asp) // 2], 3) if asp else None}

def djvu_rows(iid):
    """Per leaf: list of (y fraction, line text) from djvu.xml, cached as gz JSON."""
    out = f'{CACHE}/rows2/{iid}.json.gz'
    if os.path.exists(out):
        return json.loads(gzip.open(out).read())
    src = f'{CACHE}/djvu/{iid}.xml'
    if not os.path.exists(src):
        return None
    import html as H
    s = open(src, errors='ignore').read()
    pages = []
    for obj in re.findall(r'<OBJECT .*?</OBJECT>', s, re.S):
        hm = re.search(r'height="(\d+)"', obj)
        Hh = int(hm.group(1)) if hm else 1
        wm = re.search(r'width="(\d+)"', obj)
        Wd = int(wm.group(1)) if wm else 1
        rows = []
        for line in re.findall(r'<LINE>(.*?)</LINE>', obj, re.S):
            ws = re.findall(r'<WORD coords="([^"]+)"[^>]*>([^<]*)</WORD>', line)
            if not ws:
                continue
            ys, hs, xs = [], [], []
            for c, _ in ws:
                v = [int(x) for x in c.split(',')[:4]]
                ys.append((v[1] + v[3]) / 2); hs.append(abs(v[1] - v[3])); xs += [v[0], v[2]]
            hs.sort()
            rows.append([round(sum(ys) / len(ys) / Hh, 4), H.unescape(' '.join(w for _, w in ws)),
                         round(hs[len(hs) // 2] / Hh, 4), round(min(xs) / max(1, Wd), 4), round(max(xs) / max(1, Wd), 4)])
        pages.append(rows)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    gzip.open(out, 'wt').write(json.dumps(pages))
    return pages

def detect_page_map(rows):
    """Printed page -> leaf from running heads/folios (top 9% / bottom 10% rows)."""
    det = {}
    for i, pg in enumerate(rows):
        for y, t, *_ in pg:
            if y < 0.09 or y > 0.9:
                for n in re.findall(r'(?<![\d$.,])(\d{1,3})(?![\d,.%])', t):
                    det.setdefault(i, []).append(int(n))
    good = {}
    for i, ns in det.items():
        for n in ns:
            if any(j != i and abs(j - i) <= 3 and any(m - j == n - i for m in det[j]) for j in det):
                good[i] = n
                break
    # majority offset bands: drop isolated outliers against the local consensus
    out = {}
    for i, n in sorted(good.items()):
        near = [good[j] - j for j in good if abs(j - i) <= 8]
        if near.count(n - i) * 2 >= len(near):
            out.setdefault(str(n), i)
    return out
