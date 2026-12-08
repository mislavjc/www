import json, os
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
