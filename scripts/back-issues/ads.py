"""Period ads for tier-A issues: up to 3 full-page ad leaves from the front
and back matter, picked by ad wording and low text density. A few issues
are curated by hand (CURATED) to match the design boards."""
import re
import ia_pages

CURATED = {
    'WeirdTalesV11N02192802': [
        {'leaf': 4, 'region': [8, 6, 84, 88], 'caption': 'Have New Outer Skin'},
        {'leaf': 142, 'region': [9, 10, 41, 17], 'caption': 'Secrets and Mysteries'},
        {'leaf': 142, 'region': [9, 49, 41, 11], 'caption': 'Tobacco, Magic'},
    ],
}

AD_WORDS = re.compile(r"(?i)\b(free|send (?:no )?money|write (?:for|today|us)|coupon|money back|c\. ?o\. ?d|postpaid|dept\.?|agents? wanted|mail (?:this|today)|\$\d|price|guaranteed|order|catalog|booklet|offer|earn|salary|address)\b")
SKIP_HEAD = re.compile(r'(?i)^(weird tales|amazing stories|the eyrie|discussions|kindly mention|w\.? ?t\.?|\d+)$')
BAD = re.compile(r'(?i)continued from page|continued on page|\(continued\)|next month|in the next issue|watch for|coming next|in an early issue|the eyrie')

_vocab = None
def vocab():
    """Words seen often across the tier-A OCR: a cheap spell check for captions."""
    global _vocab
    if _vocab is None:
        import collections
        from common import all_issues, tier_of
        c = collections.Counter()
        for _, i in all_issues():
            if tier_of(i['id']) != 'A':
                continue
            rows = ia_pages.djvu_rows(i['id'])
            for pg in rows or []:
                for r in pg:
                    c.update(w.lower() for w in re.findall(r"[A-Za-z]+", r[1]))
        _vocab = {w for w, n in c.items() if n >= 8}
    return _vocab

SHORT = {'a', 'an', 'of', 'to', 'in', 'at', 'on', 'by', 'or', 'be', 'up', 'my', 'we', 'it', 'is', 'do', 'go', 'no', 'so', 'tv', 'us'}
STOP = {'to', 'the', 'of', 'you', 'for', 'at', 'in', 'is', 'a', 'an', 'and', 'that', 'this', 'by', 'or', 'on', 'with', 'how', 'your', 'my', 'we', 'it', 'be', 'are', 'as', 'not', 'but', 'from', 'has', 'have'}

def headline(rows):
    """The biggest clean line in the top 40% of a page."""
    if not rows:
        return None
    hs = sorted(r[2] for r in rows if len(r) > 2)
    if not hs:
        return None
    med = hs[len(hs) // 2]
    best = None
    for r in rows:
        y, line, h = r[0], r[1], r[2]
        if y > 0.4 or h < med * 2.0:
            continue
        line = re.sub(r'\s+', ' ', line).strip(' .,:;!-—|*')
        if SKIP_HEAD.match(line):
            continue
        words = re.findall(r"[A-Za-z'’]+", line)
        if not (1 <= len(words) <= 7) or len(''.join(words)) < 6:
            continue
        if not all(w.lower().strip("'’") in vocab() for w in words):
            continue
        if len(words) < 2 or not line[0].isupper() or words[-1].lower() in STOP or words[0].lower() in STOP - {'how', 'the', 'a', 'an'}:
            continue
        if sum(w[0].isupper() for w in words) * 2 < len(words) or re.search(r'\d', line.replace('$', '')) and not re.search(r'\$\d', line):
            continue
        if re.search(r'(?i)\b(january|february|march|april|may|june|july|august|september|october|november|december)\b', line):
            continue
        if any(len(w) <= 2 and w.lower() not in SHORT for w in words):
            continue
        if any(len(w) > 2 and not (w.islower() or w.isupper() or w.istitle()) for w in words):
            continue
        if re.search(r'[^A-Za-z0-9\s,\'’!?.&$-]', line):
            continue
        if best is None or h > best[0]:
            best = (h, line)
    if not best:
        return None
    line = best[1]
    if line.isupper():
        line = ' '.join(w.capitalize() if len(w) > 3 or i == 0 else w.lower() for i, w in enumerate(line.split()))
    return line[:48]

def pick(iid, detail):
    if iid in CURATED:
        return CURATED[iid]
    rows = ia_pages.djvu_rows(iid)
    if not rows or len(rows) < 20:
        return None
    n = len(rows)
    cand = list(range(1, 7)) + list(range(n - 8, n - 1))
    scored = []
    for i in cand:
        t = '\n'.join(r[1] for r in rows[i])
        if not t or BAD.search(re.sub(r'\s+', ' ', t)):
            continue
        hits = len(AD_WORDS.findall(t))
        if hits < 3 or len(t) > 3200:
            continue
        cap = headline(rows[i])
        if not cap:
            continue
        scored.append((hits / (1 + len(t) / 1500), i, cap))
    scored.sort(reverse=True)
    out, caps = [], set()
    for _, i, cap in scored:
        if cap.lower() in caps:
            continue
        caps.add(cap.lower())
        out.append({'leaf': i, 'region': [0, 0, 100, 100], 'caption': cap})
        if len(out) == 3:
            break
    return sorted(out, key=lambda a: a['leaf']) or None
