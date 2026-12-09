"""Write public/lab/back-issues/data/search.json, the browse page's lazy search index.

Issues are numbered by their position in runs.json (run order, then issue
order), the same numbering the wall gives each cover. People carry every issue
they are credited in, in any role; stories carry their issue. Stories are the fiction and poems in the contents; essays,
reviews, letters and OCR'd article lists stay out.

  {"people": [[name, [issue, ...]], ...], "stories": [[title, issue], ...]}

  python3 scripts/back-issues/search_index.py
"""
import json
import os

STORY_TYPES = {'short story', 'novelette', 'novella', 'serial', 'poem'}

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
DATA = os.path.join(ROOT, 'app', 'lab', 'back-issues', 'data')
PUBLIC = os.path.join(ROOT, 'public', 'lab', 'back-issues', 'data')


def load(name):
    with open(os.path.join(DATA, name)) as f:
        return json.load(f)


def build():
    runs = load('runs.json')['runs']
    people = load('people.json')
    credits = load('credits.json')
    index = {}
    for run in runs:
        for issue in run['issues']:
            index[issue['id']] = len(index)

    by_person = {}
    for issue_id, roles in credits.items():
        if issue_id not in index:
            continue
        for ids in roles.values():
            for pid in ids:
                by_person.setdefault(pid, set()).add(index[issue_id])
    people_rows = [
        [p['name'], sorted(by_person[p['id']])]
        for p in people
        if by_person.get(p['id'])
    ]

    stories = []
    for run in runs:
        details = load(os.path.join('details', run['slug'] + '.json'))
        for issue in run['issues']:
            seen = set()
            for entry in (details.get(issue['id']) or {}).get('contents', []):
                title = entry.get('title')
                if not title or entry.get('type') not in STORY_TYPES or title in seen:
                    continue
                seen.add(title)
                stories.append([title, index[issue['id']]])

    os.makedirs(PUBLIC, exist_ok=True)
    out = os.path.join(PUBLIC, 'search.json')
    with open(out, 'w') as f:
        json.dump({'people': people_rows, 'stories': stories}, f, ensure_ascii=False, separators=(',', ':'))
    print('search.json', os.path.getsize(out), 'people', len(people_rows), 'stories', len(stories))


if __name__ == '__main__':
    build()
