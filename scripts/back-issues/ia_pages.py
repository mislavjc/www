"""Per-item Internet Archive page data from the cache: printed page -> leaf
maps (from _page_numbers.json) and per-leaf OCR text (hOCR search text)."""
import gzip, json, os, re
from common import CACHE

def page_numbers(iid):
    """Printed page -> leaf (0-based n-index), or {} when IA has no usable map."""
    p = f'{CACHE}/pn/{iid}.json'
    if not os.path.exists(p):
        return {}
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
    best = min(pm.items(), key=lambda kv: abs(int(kv[0]) - p))
    if abs(int(best[0]) - p) > 4:
        return None
    return best[1] + (p - int(best[0]))

def leaf_texts(iid):
    """List of OCR text per leaf, or None."""
    a, b = f'{CACHE}/st/{iid}.txt.gz', f'{CACHE}/st/{iid}.idx.gz'
    if not (os.path.exists(a) and os.path.exists(b)):
        return None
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
