"""Wikidata (P1233 = ISFDB author id) and enwiki summaries, cached."""
import json, os, time, urllib.parse, urllib.request
from common import CACHE

UA = {'User-Agent': 'BackIssuesLab/0.2 (https://mislavjc.com; mislav) build script',
      'Accept': 'application/sparql-results+json'}

def sparql(isfdb_ids):
    path = f'{CACHE}/wikidata.json'
    have = json.load(open(path)) if os.path.exists(path) else {}
    todo = [i for i in sorted(set(isfdb_ids)) if str(i) not in have]
    for k in range(0, len(todo), 400):
        chunk = todo[k:k + 400]
        q = ('SELECT ?isfdb ?item ?desc ?born ?died ?article WHERE { VALUES ?isfdb {%s} ?item wdt:P1233 ?isfdb. '
             'OPTIONAL{?item schema:description ?desc FILTER(lang(?desc)="en")} OPTIONAL{?item wdt:P569 ?born} '
             'OPTIONAL{?item wdt:P570 ?died} OPTIONAL{?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>} }'
             % ' '.join(f'"{i}"' for i in chunk))
        data = urllib.parse.urlencode({'query': q}).encode()
        for a in range(5):
            try:
                r = urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql', data=data, headers=UA), timeout=120)
                rows = json.load(r)['results']['bindings']; break
            except Exception as e:
                print('sparql retry', e); time.sleep(10 * (a + 1))
        else:
            raise SystemExit('wikidata failed')
        for i in chunk:
            have.setdefault(str(i), None)
        for b in rows:
            k2 = b['isfdb']['value']
            cur = have.get(k2) or {}
            if not cur:
                cur = {'wikidata': b['item']['value'].rsplit('/', 1)[1]}
            for f in ('desc', 'born', 'died', 'article'):
                if f in b and f not in cur:
                    cur[f] = b[f]['value'][:10] if f in ('born', 'died') else b[f]['value']
            have[k2] = cur
        json.dump(have, open(path, 'w'))
        time.sleep(1)
    return have

def summary(article_url):
    path = f'{CACHE}/enwiki.json'
    have = json.load(open(path)) if os.path.exists(path) else {}
    if article_url in have:
        return have[article_url]
    title = article_url.rsplit('/wiki/', 1)[1]
    try:
        r = urllib.request.urlopen(urllib.request.Request(
            'https://en.wikipedia.org/api/rest_v1/page/summary/' + title, headers={'User-Agent': UA['User-Agent']}), timeout=60)
        ex = json.load(r).get('extract') or ''
    except Exception:
        ex = ''
    have[article_url] = ex
    json.dump(have, open(path, 'w'))
    return ex
