"""IA item descriptions: plain text for every item, and parsed contents for
Byte ("p.20 TITLE / [theme X] [author Y]") and If (ISFDB excerpt lists)."""
import html, json, os, re
from common import CACHE

def meta(iid):
    p = f'{CACHE}/meta/{iid}.json'
    if not os.path.exists(p):
        return {}
    try:
        return json.load(open(p)).get('metadata', {})
    except Exception:
        return {}

def plain(desc):
    if isinstance(desc, list):
        desc = '\n'.join(desc)
    s = re.sub(r'<br\s*/?>|</p>|</li>', '\n', desc or '')
    s = re.sub(r'<li>', '• ', s)
    s = html.unescape(re.sub(r'<[^>]+>', '', s))
    return re.sub(r'\n{3,}', '\n\n', s).strip()

def byte_contents(desc):
    lines = [l.strip() for l in plain(desc).split('\n')]
    out = []
    for k, l in enumerate(lines):
        m = re.match(r'^p\.?\s*(\d{1,3})\s+(.+)$', l)
        if not m:
            continue
        e = {'page': m.group(1), 'title': m.group(2).strip(), 'writers': [], 'artists': []}
        if k + 1 < len(lines) and lines[k + 1].startswith('['):
            tag = lines[k + 1]
            a = re.search(r'\[author ([^\]]+)\]', tag)
            t = re.search(r'\[theme ([^\]]+)\]', tag)
            if a:
                e['_names'] = [n.strip() for n in re.split(r',| and |&', a.group(1)) if n.strip()]
            if t:
                e['type'] = t.group(1).strip().lower()
        out.append(e)
    return out

def byte_description(desc):
    s = plain(desc)
    if re.search(r'^p\.?\s*\d', s, re.M):
        return None
    if len(s) < 40 or re.fullmatch(r'(?i)byte magazine.*', s):
        return None
    return s

def if_description(desc):
    s = plain(desc)
    s = re.sub(r'\(Contents information excerpted from[^)]*\)', '', s).strip()
    head = s.split('Art:')[0].strip() if 'Art:' in s else ''
    return head or None
