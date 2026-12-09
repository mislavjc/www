import json, os, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.environ.get('BI_CACHE', os.path.expanduser('~/.capy/work/bi'))
RUNS = os.path.join(ROOT, 'app/lab/back-issues/data/runs.json')
TIERS = os.environ.get('BI_TIERS', os.path.join(os.path.dirname(__file__), 'rights-tiers.json'))

def runs():
    return json.load(open(RUNS))

def all_issues():
    return [(r['slug'], i) for r in runs()['runs'] for i in r['issues']]

_t = None
def tier_of(issue_id):
    global _t
    if _t is None:
        _t = {k: v[0] for run in json.load(open(TIERS)).values() for k, v in run.items()}
    return _t.get(issue_id, 'D')

_OPEN = re.compile(r'(^|[\s(\[{—–-])$')

def curly(text):
    """Typographic quotes: an opening quote after a start, space or dash; a closing one (or an apostrophe) otherwise."""
    if not text or ("'" not in text and '"' not in text):
        return text
    out = []
    for i, ch in enumerate(text):
        if ch in '"\'':
            opening = bool(_OPEN.search(text[:i]))
            if ch == '"':
                out.append('\u201c' if opening else '\u201d')
            else:
                out.append('\u2018' if opening and i + 1 < len(text) and not text[i + 1].isdigit() else '\u2019')
        else:
            out.append(ch)
    return ''.join(out)

def curl_contents(detail):
    """Curls the displayed text of an issue's contents in place."""
    for entry in detail.get('contents', []):
        for key in ('title', 'series', 'part'):
            if entry.get(key):
                entry[key] = curly(entry[key])
    return detail
