"""Best-effort contents from the OCR of a magazine's own contents page
(Arts & Architecture "CONTENTS FOR …", Građevinar "SADRŽAJ", Byte "In This
Issue"). Returns ContentsEntry drafts or None when the result looks unsafe."""
import re
import ia_pages

NAME = r"[A-Z][a-zA-Z'\-]+\.?(?: (?:[A-Z]\.|[A-Z][a-zA-Z'\-]+|de|van|von|der))*(?: [A-Z][a-zA-Z'\-]+)"
SECTION = re.compile(r'\b(ARTICLES|ARCHITECTURE|SPECIAL FEATURES|ARTS?|FEATURES|DEPARTMENTS|PLANNING|DESIGN|PRODUCTS|ENGINEERING|CONTENTS FOR [A-Z]+ \d{4}|FOR [A-Z]+ \d{4})\b')

def letters_ratio(s):
    return sum(c.isalpha() or c.isspace() for c in s) / max(1, len(s))

def split_entries(block, max_page):
    block = re.sub(r'\s+', ' ', block)
    segs = re.findall(r'(.*?)\s(\d{1,3})(?=\s|$)', block + ' ')
    out = []
    for text, page in segs:
        text = SECTION.sub(' ', text).strip(' .,;:-—')
        text = re.sub(r'\s+', ' ', text)
        if out and (not text or text[0].islower() or text.startswith('by ') or re.match(r'^(No\.|#)$', out[-1][0].split()[-1] if out[-1][0] else '')):
            prev_t, prev_p = out.pop()
            text = (prev_t + ' ' + prev_p + ' ' + text).strip()
        out.append((text, page))
    good = []
    for text, page in out:
        text = re.sub(r'^(?:[^A-Za-z0-9"“]+|[a-z]\]\s*|ARTICLES?\s+|FEATURES?\s+)+', '', text).strip()
        if re.search(r'[^\x00-\u024f\u2010-\u201f]', text):
            continue
        p = int(page)
        if not (1 <= p <= max_page) or not (4 <= len(text) <= 140) or letters_ratio(text) < 0.85:
            continue
        if sum(1 for w in text.split() if len(w) == 1 and w.isalpha() and w not in 'aAI&') > 2:
            continue
        good.append((text, page))
    return good

def to_entry(text, page, syn):
    e = {'page': page, 'title': text, 'writers': [], 'artists': []}
    m = re.match(r'^(.+?),? by (.+)$', text)
    if m:
        e['title'] = m.group(1).strip(' ,')
        names = re.sub(r',?\s*(architects?|engineers?|designers?|landscape architects?|and associates|associates)\b.*$', '', m.group(2), flags=re.I)
        for n in re.split(r'\s*(?:,| and |&|-(?=[A-Z]))\s*', names):
            n = n.strip(' .')
            if re.fullmatch(NAME, n) and len(n.split()) <= 4:
                e['writers'].append({'id': syn(n)})
    return e

def aa(iid, texts, leaves, syn):
    for i, t in enumerate(texts[:16]):
        m = re.search(r'CONTENTS\s+FOR\s+[A-Z]+[ ,-]*\d{4}', t)
        if not m:
            continue
        block = t[m.end():]
        end = re.search(r'ARTS\s*(AND|&)\s*ARCHITECTURE is published|is published monthly', block, re.I)
        block = block[:end.start()] if end else block[:1500]
        es = split_entries(block, (leaves or 200) + 20)
        if len(es) >= 3:
            return [to_entry(t2, p, syn) for t2, p in es], i
    return None, None

TITLES = re.compile(r'^(?:prof|dr|ing|dipl|inž|inz|arh|mr|doc|akad|građ|grad|el|stroj)\.?$', re.I)

def gradjevinar(iid, texts, leaves, syn):
    for i, t in enumerate(texts[:12]):
        m = re.search(r'SADR[ŽZ]AJ', t)
        if not m:
            continue
        block = re.sub(r'(\w)[¬\-]\s+(\w)', r'\1\2', t[m.end():m.end() + 2200])
        block = re.split(r'\b(CONTENTS|INHALT|SOMMAIRE|SUMMARY|СОДЕРЖАНИЕ)\b', block)[0]
        block = re.sub(r'\s+', ' ', block)
        es = []
        for title, page in re.findall(r'([A-ZČĆŽŠĐa-zčćžšđ][^\d]{6,160}?)[\s.·…]+(\d{1,3})(?=\s|$)', block):
            title = title.strip(' .,—-')
            if letters_ratio(title) >= 0.85 and title[0].isupper() and 1 <= int(page):
                es.append((title, page))
        if len(es) >= 3:
            out = []
            for title, page in es:
                e = {'page': page, 'title': title, 'writers': [], 'artists': []}
                if ':' in title:
                    left, right = title.split(':', 1)
                    toks = [x for x in re.split(r'[\s,]+', left) if x and not TITLES.match(x.strip('.'))]
                    name = [x for x in toks[-2:] if re.fullmatch(r'[A-ZČĆŽŠĐ][a-zčćžšđ]*\.?', x)]
                    if len(name) == 2 and len(right.strip()) > 4:
                        e['title'] = right.strip()
                        e['writers'] = [{'id': syn(' '.join(name))}]
                out.append(e)
            return out, i
    return None, None

def byte(iid, texts, leaves, syn):
    for i, t in enumerate(texts[:14]):
        m = re.search(r'(?i)\bin this issue\b|\bcontents\b', t)
        if not m or not re.search(r'(?i)features', t):
            continue
        block = t[m.end():m.end() + 2500]
        es = []
        for page, title in re.findall(r'(?:^|\s)(\d{1,3})\s+([A-Z][^\d]{6,90}?)(?=\s+\d{1,3}\s|$)', block):
            title = re.sub(r'\s+', ' ', title).strip(' .,—-')
            if letters_ratio(title) >= 0.88 and 1 <= int(page) <= (leaves or 400) + 20:
                es.append((title, page))
        if len(es) >= 5:
            return [{'page': p, 'title': ti, 'writers': [], 'artists': []} for ti, p in es], i
    return None, None

FN = {'arts-architecture': aa, 'gradjevinar': gradjevinar}

def contents(slug, iid, leaves=None, syn=None):
    texts = ia_pages.leaf_texts(iid)
    if not texts or slug not in FN:
        return None
    es, leaf = FN[slug](iid, texts, leaves, syn or (lambda n: 0))
    if not es:
        return None
    pages = sorted(int(e['page']) for e in es)
    med = pages[len(pages) // 2]
    span = 2 * (leaves or 120)
    es = [e for e in es if abs(int(e['page']) - med) <= span]
    if len(es) < 3:
        return None
    pages = [int(e['page']) for e in es]
    # confidence: mostly ascending within the list, not all on one page
    asc = sum(1 for a, b in zip(pages, pages[1:]) if b >= a) / max(1, len(pages) - 1)
    if len(set(pages)) < 3 or asc < 0.5:
        return None
    for e in es:
        e['_tocLeaf'] = leaf
    if slug == 'arts-architecture':
        m = re.search(r'EDITOR:?\s+([A-Z][A-Z.]+(?: [A-Z][A-Z.]+){1,2})\b', texts[leaf] if leaf is not None else '')
        if m and syn:
            es[0]['_editor'] = {'id': syn(m.group(1).title())}
    es.sort(key=lambda e: int(e['page']))
    return es

def byte_rows(iid, leaves, syn):
    """Byte contents pages from djvu rows: a title line ending in its page,
    followed by a description. Only issues where many rows parse cleanly."""
    rows = ia_pages.djvu_rows(iid)
    if not rows:
        return None, None
    best = None
    for i, pg in enumerate(rows[:16]):
        lines = [re.sub(r'\s+', ' ', r[1]).strip() for r in pg]
        if not any(re.search(r'(?i)\b(contents|in this issue)\b', l) for l in lines[:12]):
            continue
        es = []
        for k, l in enumerate(lines):
            m = re.match(r'^([A-Z][^|]{2,80}?)[\s.…]*\b(\d{1,3})$', l)
            if not m:
                continue
            title = m.group(1).strip(' .…')
            if re.search(r'\d\s*$', title) or letters_ratio(title) < 0.88:
                continue
            prev = lines[k - 1] if k else ''
            if prev and len(prev) < 40 and prev[:1].isupper() and not re.search(r'[.\d]$', prev) and not re.search(r'(?i)contents|byte', prev):
                title = prev + ' ' + title
            title = re.sub(r'^(?:FEATURES|THEMES|REVIEWS|KERNEL|DEPARTMENTS|SPECIAL SECTION|IN DEPTH|COLUMNS)\s+', '', title)
            if len(title.split()) < 2 or re.search(r'(?i)\bcontents\b|^byte$', title):
                continue
            e = {'page': m.group(2), 'title': title, 'writers': [], 'artists': []}
            mb = re.match(r'^(.+?) (?:by|conducted by) (.+)$', title)
            if mb:
                e['title'] = mb.group(1)
                names = re.sub(r'[\]\}\\|]ohn', 'John', mb.group(2))
                for n in re.split(r',| and ', names):
                    n = re.sub(r',?\s*(M\.D|Ph\.D)\.?$', '', n.strip(' .'))
                    if syn and re.fullmatch(NAME, n) and len(n.split()) <= 4:
                        e['writers'].append({'id': syn(n)})
            es.append(e)
        if len(es) >= 6 and len({e['page'] for e in es}) >= 5 and (best is None or len(es) > len(best[0])):
            best = (es, i)
    return best if best else (None, None)
