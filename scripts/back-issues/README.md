# Back Issues data pipeline

Builds every dataset under `app/lab/back-issues/data/` and
`public/lab/back-issues/data/` from public sources. Shapes are typed in
`app/lab/back-issues/lib/model.ts`. Python 3 stdlib only, plus Docker for the
ISFDB database. Caches live in `$BI_CACHE` (default `~/.capy/work/bi`) and stay
out of git.

## Sources

- **ISFDB** (CC BY 4.0, credit "Contents and credits: ISFDB, CC BY 4.0"): the
  official MySQL backup mirrored on the Internet Archive,
  [`backup-MySQL-55-2021-11-06`](https://archive.org/details/backup-MySQL-55-2021-11-06).
  We never crawl isfdb.org.
- **Internet Archive** per item: `/metadata/<id>`, `_page_numbers.json`,
  hOCR search text + page index, `_djvu.xml` (only for items without the
  former), IIIF v3 manifests for tier-A issues.
- **Wikidata** (CC0): one batched SPARQL query on P1233 (ISFDB author id);
  enwiki REST `page/summary` only when Wikidata has no description.
- **Rights tiers**: `rights-tiers.json` (WWW-34, copyright renewals).

## Run

```sh
# 1. ISFDB into a local MariaDB (one-off, ~3 min import)
mkdir -p ~/.capy/work/isfdb && cd ~/.capy/work/isfdb
curl -LO https://archive.org/download/backup-MySQL-55-2021-11-06/backup-MySQL-55-2021-11-06.zip
unzip backup-MySQL-55-2021-11-06.zip -d dump
docker run -d --name isfdb -e MARIADB_ROOT_PASSWORD=isfdb -e MARIADB_DATABASE=isfdb \
  mariadb:10.11 --max-allowed-packet=512M
docker exec -i isfdb mariadb -uroot -pisfdb isfdb < dump/cygdrive/c/ISFDB/Backups/backup-MySQL-55-2021-11-06

# 2. Export the rows we need (writes $BI_CACHE/isfdb.json)
python3 scripts/back-issues/isfdb_export.py

# 3. Fetch IA files (polite: 6 threads, cached, resumable)
python3 scripts/back-issues/ia_fetch.py meta pn st man djvu

# 4. Build everything (add --no-net to reuse cached Wikidata/enwiki)
python3 scripts/back-issues/build.py

# 5. Offsets for contents rows still without a leaf (fetches djvu.xml as needed)
python3 scripts/back-issues/leaf_offsets.py
```

## What each step does

- `isfdb_issues.py` matches every Weird Tales, Amazing Stories and If issue to
  its ISFDB magazine pub by title prefix + year + month (month ranges like
  "August-September 1936" count for each month). UK reprints are skipped; the
  Canadian Weird Tales scans pick the `C$`-priced pub; a pub whose notes or
  web pages name the IA identifier wins. Variant titles resolve to their parent
  title's canonical authors, keeping the printed byline as `as`
  ("M. Brundage" -> Margaret Brundage). Interior art merges into the story it
  illustrates; letters collapse into one "Letters" entry; serial parts link
  across issues through the parent title.
- `ia_pages.py` maps printed pages to leaves: IA's `_page_numbers.json`
  when present (confidence >= 50), else folios read from `djvu.xml` running
  heads and feet, kept only where neighbouring leaves agree on the offset
  (132/132 agreement with IA's own map on Weird Tales Dec 1930).
- `descriptions.py` parses Byte's "p.20 TITLE / [theme] [author]" item
  descriptions and keeps the free-text note of If descriptions.
- `ocr_toc.py` reads Arts & Architecture "CONTENTS FOR …", Građevinar
  "SADRŽAJ" and Byte contents pages from OCR, dropping anything that fails the
  confidence checks (ascending pages, Latin text, plausible titles).
- `ads.py` picks up to three full-page ads per tier-A issue from the front and
  back matter (ad wording, low text density, a clean large headline as the
  caption); WT Feb 1928 is curated.
- `color.py` buckets each cover's loudest colour into the `HUES` by OKLCH.

People ids are ISFDB author ids; people from Byte descriptions and OCR get
synthetic ids from 10,000,001. Letter-column writers live only in
`people-detail.json` (`minor: true`) to keep `people.json` small.
