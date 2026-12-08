"""Export the ISFDB rows Back Issues needs from a local MariaDB loaded with the
official ISFDB backup (see README). Writes $BI_CACHE/isfdb.json.

  python3 scripts/back-issues/isfdb_export.py
"""
import json, os, re, subprocess
from common import CACHE

DB = os.environ.get('ISFDB_CONTAINER', 'isfdb')
PREFIXES = ['Weird Tales', 'Amazing Stories', 'Amazing Science Fiction Stories',
            'Amazing Science Fiction', 'If', 'Worlds of If']

def q(sql):
    out = subprocess.run(['docker', 'exec', '-i', DB, 'mariadb', '-uroot', '-pisfdb', 'isfdb', '-B', '-N'],
                         input=sql.encode(), capture_output=True, check=True).stdout.decode('utf-8', 'replace')
    rows = []
    for line in out.split('\n'):
        if not line:
            continue
        cells = []
        for c in line.split('\t'):
            if c == 'NULL':
                cells.append(None)
            else:
                cells.append(re.sub(r'\\(.)', lambda m: {'n': '\n', 't': '\t', '0': '\0'}.get(m.group(1), m.group(1)), c))
        rows.append(cells)
    return rows

def ids(xs):
    return ','.join(str(int(x)) for x in sorted(set(xs))) or '0'

like = ' or '.join(f"pub_title like '{p}, %'" for p in PREFIXES)
pubs = q(f"select pub_id, pub_title, pub_year, pub_pages, pub_price, note_id from pubs where pub_ctype='MAGAZINE' and ({like})")
pub_ids = [r[0] for r in pubs]
content = q(f"select pc.pub_id, pc.pubc_page, t.title_id, t.title_title, t.title_ttype, t.title_storylen, t.series_id, t.title_seriesnum, t.title_parent, t.title_copyright from pub_content pc join titles t on t.title_id=pc.title_id where pc.pub_id in ({ids(pub_ids)})")
title_ids = [r[2] for r in content] + [r[8] for r in content if r[8] and r[8] != '0']
parents = q(f"select title_id, title_title, title_ttype, title_parent, series_id, title_seriesnum from titles where title_id in ({ids(r[8] for r in content if r[8] and r[8] != '0')})")
ca = q(f"select title_id, author_id from canonical_author where ca_status=1 and title_id in ({ids(title_ids)}) order by ca_id")
editors = q(f"select pub_id, author_id from pub_authors where pub_id in ({ids(pub_ids)}) order by pa_id")
author_ids = [r[1] for r in ca] + [r[1] for r in editors]
authors = q(f"select a.author_id, a.author_canonical, a.author_birthdate, a.author_deathdate, a.author_legalname from authors a where a.author_id in ({ids(author_ids)})")
series = q(f"select series_id, series_title from series where series_id in ({ids([r[6] for r in content if r[6]] + [r[4] for r in parents if r[4]])})")
notes = q(f"select note_id, note_note from notes where note_id in ({ids(r[5] for r in pubs if r[5])})")
web = q(f"select pub_id, url from webpages where pub_id in ({ids(pub_ids)})")
awiki = q(f"select author_id, url from webpages where author_id in ({ids(author_ids)}) and url like '%wikipedia.org%'")

json.dump({
    'source': 'ISFDB MySQL backup 2021-11-06 (archive.org/details/backup-MySQL-55-2021-11-06), CC BY 4.0',
    'pubs': pubs, 'content': content, 'parents': parents, 'ca': ca, 'editors': editors,
    'authors': authors, 'series': series, 'notes': notes, 'web': web, 'awiki': awiki,
}, open(f'{CACHE}/isfdb.json', 'w'), ensure_ascii=False)
print('pubs', len(pubs), 'content', len(content), 'authors', len(authors))
