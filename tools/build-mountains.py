#!/usr/bin/env python3
"""Write heights.js: a mountain for each week and a mountain for each season.

Weekly list: mountains, hills and summits from Wikidata with an English Wikipedia
article. The height of each one is read from the infobox of that article, and
the mountain is kept only when Wikidata and Wikipedia agree. From those, the
script picks the mountain with articles in the most languages in each step of
STEP feet, so no two neighbours are more than STEP feet apart.

Season list: the hand-picked mountains in SEASON below. The script adds their
country and range from Wikidata.

Run from the repo root:  python3 tools/build-mountains.py
Stdlib only. Downloads are cached in tools/.cache/ (gitignored).
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache"
UA = "pushup-challenge-heights/1.0 (static site build script)"
LOW, HIGH, STEP = 17, 3212, 15
M_TO_FT = 3.28084

# name, feet, source, how the page states the height. Read by hand on 2026-11-24.
SEASON = [
    ("Arthur's Seat", 823, "https://en.wikipedia.org/wiki/Arthur%27s_Seat", "converted from 251 m; page shows 251 m (823 ft)"),
    ("Rock of Gibraltar", 1398, "https://en.wikipedia.org/wiki/Rock_of_Gibraltar", "converted from 426 m; page shows 426 m (1,398 ft)"),
    ("Scafell Pike", 3209, "https://en.wikipedia.org/wiki/Scafell_Pike", "converted from 978 m; page shows 978 m (3,209 ft)"),
    ("Snowdon", 3559, "https://en.wikipedia.org/wiki/Snowdon", "converted from 1084.74 m; page shows 1,084.74 m (3,558.9 ft)"),
    ("Mount Vesuvius", 4203, "https://en.wikipedia.org/wiki/Mount_Vesuvius", "converted from 1281 m; page shows 1,281 m (4,203 ft)"),
    ("Ben Nevis", 4413, "https://en.wikipedia.org/wiki/Ben_Nevis", "converted from 1345 m; page shows 1,345 m (4,413 ft)"),
    ("Mount Washington in New Hampshire", 6288, "https://en.wikipedia.org/wiki/Mount_Washington", "stated in feet; page shows 6,288.3 ft (1,916.7 m)"),
    ("Mount Mitchell", 6684, "https://en.wikipedia.org/wiki/Mount_Mitchell", "stated in feet; page shows 6,684 ft (2,037 m)"),
    ("Mount Kosciuszko", 7310, "https://en.wikipedia.org/wiki/Mount_Kosciuszko", "converted from 2228 m; page shows 2,228 m (7,310 ft)"),
    ("Mount St. Helens", 8363, "https://en.wikipedia.org/wiki/Mount_St._Helens", "stated in feet; page shows 8,363 ft (2,549 m); height after the 1980 eruption"),
    ("Mount Olympus in Greece", 9573, "https://en.wikipedia.org/wiki/Mount_Olympus", "converted from 2917.727 m; page shows 2,917.727 m (9,572.60 ft)"),
    ("Mount Hood", 11249, "https://en.wikipedia.org/wiki/Mount_Hood", "stated in feet; page shows 11,249 ft (3,429 m)"),
    ("Mount Fuji", 12389, "https://en.wikipedia.org/wiki/Mount_Fuji", "converted from 3776.24 m; page shows 3,776.24 m (12,389 ft 3 in); from the article's first paragraph"),
    ("Mauna Kea", 13803, "https://en.wikipedia.org/wiki/Mauna_Kea", "stated in feet; page shows 13,803 ft (4,207 m); above sea level"),
    ("Mount Rainier", 14406, "https://en.wikipedia.org/wiki/Mount_Rainier", "stated in feet; page shows 14,406 feet (4,391 m); 2025 measurement; older sources say 14,410 or 14,411"),
    ("Matterhorn", 14692, "https://en.wikipedia.org/wiki/Matterhorn", "converted from 4478 m; page shows 4,478 m (14,692 ft)"),
    ("Mont Blanc", 15766, "https://en.wikipedia.org/wiki/Mont_Blanc", "converted from 4805.59 m; page shows 4,805.59 m (15,766.4 ft); ice cap height changes from survey to survey"),
    ("Mount Elbrus", 18510, "https://en.wikipedia.org/wiki/Mount_Elbrus", "converted from 5642 m; page shows 5,642 m (18,510 ft)"),
    ("Mount Kilimanjaro", 19341, "https://en.wikipedia.org/wiki/Mount_Kilimanjaro", "converted from 5895 m; page shows 5,895 m (19,341 ft)"),
    ("Denali", 20310, "https://en.wikipedia.org/wiki/Denali", "stated in feet; page shows 20,310 ft (6,190 m)"),
    ("Aconcagua", 22858, "https://en.wikipedia.org/wiki/Aconcagua", "converted from 6967.16 m; page shows 6,967.16 m (22,858.1 ft)"),
    ("Nanda Devi", 25646, "https://en.wikipedia.org/wiki/Nanda_Devi", "converted from 7817 m; page shows 7,817 m (25,646 ft)"),
    ("Annapurna", 26545, "https://en.wikipedia.org/wiki/Annapurna", "converted from 8091 m; page shows 8,091 m (26,545 ft)"),
    ("K2", 28251, "https://en.wikipedia.org/wiki/K2", "converted from 8611 m; page shows 8,611 m (28,251 ft)"),
    ("Mount Everest", 29032, "https://en.wikipedia.org/wiki/Mount_Everest", "converted from 8848.86 m; page shows 8,848.86 m (29,031.7 ft); 29,031.7 ft rounded up"),
]

# Wikidata labels that read badly in "X is in <country>".
COUNTRY_NAMES = {
    "People's Republic of China": "China",
    "Kingdom of the Netherlands": "Netherlands",
    "Kingdom of Denmark": "Denmark",
    "State of Palestine": "Palestine",
}


def get(url, cache_name):
    path = CACHE / cache_name
    if path.exists():
        return json.loads(path.read_text())
    data = None
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = json.loads(r.read())
            break
        except urllib.error.HTTPError as e:  # rate limit: wait as long as the server asks
            if attempt == 5 or e.code not in (429, 500, 502, 503, 504):
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 15 * (attempt + 1)
            print(f"retry {cache_name} in {wait}s: {e}", file=sys.stderr)
            time.sleep(wait)
    path.write_text(json.dumps(data))
    time.sleep(3)
    return data


def sparql(query, cache_name):
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
    return get(url, cache_name)["results"]["bindings"]


def title_of(url):
    return urllib.parse.unquote(url.rsplit("/wiki/", 1)[1]).replace("_", " ")


def split(v):
    return sorted({COUNTRY_NAMES.get(x, x) for x in v.split("|") if x}) if v else []


WEEKLY_QUERY = f"""
SELECT ?item ?label ?article (GROUP_CONCAT(DISTINCT ?ft; separator="|") AS ?fts)
  (GROUP_CONCAT(DISTINCT ?countryLabel; separator="|") AS ?countries)
  (GROUP_CONCAT(DISTINCT ?rangeLabel; separator="|") AS ?ranges) (MAX(?links) AS ?sitelinks) WHERE {{
  VALUES ?cls {{ wd:Q8502 wd:Q54050 wd:Q207326 }}
  ?item wdt:P31 ?cls.
  ?item p:P2044/psn:P2044/wikibase:quantityAmount ?m.
  BIND(?m * {M_TO_FT} AS ?ft) FILTER(?ft >= {LOW - 20} && ?ft <= {HIGH})
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
  ?item wikibase:sitelinks ?links. FILTER(?links >= 3)
  ?item rdfs:label ?label. FILTER(LANG(?label) = "en")
  OPTIONAL {{ ?item wdt:P17 ?country. ?country rdfs:label ?countryLabel. FILTER(LANG(?countryLabel) = "en") }}
  OPTIONAL {{ ?item wdt:P4552 ?range. ?range rdfs:label ?rangeLabel. FILTER(LANG(?rangeLabel) = "en") }}
}} GROUP BY ?item ?label ?article
"""


def season_query(titles):
    values = " ".join(f'"{t}"@en' for t in titles)
    return f"""
SELECT ?title (GROUP_CONCAT(DISTINCT ?countryLabel; separator="|") AS ?countries)
  (GROUP_CONCAT(DISTINCT ?rangeLabel; separator="|") AS ?ranges) WHERE {{
  VALUES ?title {{ {values} }}
  ?article schema:name ?title; schema:isPartOf <https://en.wikipedia.org/>; schema:about ?item.
  OPTIONAL {{ ?item wdt:P17 ?country. ?country rdfs:label ?countryLabel. FILTER(LANG(?countryLabel) = "en") }}
  OPTIONAL {{ ?item wdt:P4552 ?range. ?range rdfs:label ?rangeLabel. FILTER(LANG(?rangeLabel) = "en") }}
}} GROUP BY ?title
"""


NUM = r"([0-9][0-9,]*(?:\.[0-9]+)?)"


def infobox_height(text):
    """Return (feet, how the page states it) from the first mountain infobox, or None."""
    m = re.search(r"\|\s*elevation_m\s*=\s*" + NUM, text)
    if m:
        v = float(m.group(1).replace(",", ""))
        return round(v * M_TO_FT), f"converted from {m.group(1)} m; infobox elevation_m"
    m = re.search(r"\|\s*elevation_ft\s*=\s*" + NUM, text)
    if m:
        return round(float(m.group(1).replace(",", ""))), f"stated in feet; infobox elevation_ft is {m.group(1)}"
    m = re.search(r"\|\s*elevation\s*=\s*([^\n|]*(?:\|[^\n]*)?)", text)
    if m:
        line = m.group(1)
        c = re.search(r"\{\{\s*(?:convert|cvt)\s*\|\s*" + NUM + r"\s*\|\s*(m|ft)\b", line, re.I) or \
            re.search(NUM + r"\s*(m|ft|metres|meters|feet)\b", line)
        if c:
            v = float(c.group(1).replace(",", ""))
            if c.group(2).lower().startswith("m"):
                return round(v * M_TO_FT), f"converted from {c.group(1)} m; infobox elevation"
            return round(v), f"stated in feet; infobox elevation is {c.group(1)} ft"
    return None


def wikitexts(titles):
    out = {}
    for i in range(0, len(titles), 50):
        batch = titles[i:i + 50]
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main",
            "titles": "|".join(batch), "redirects": 1, "format": "json", "formatversion": 2,
        })
        data = get(url, f"wp-{i // 50:04d}.json")["query"]
        back = {r["to"]: r["from"] for r in data.get("redirects", [])}
        norm = {n["to"]: n["from"] for n in data.get("normalized", [])}
        for page in data.get("pages", []):
            if "revisions" not in page:
                continue
            t = page["title"]
            t = back.get(t, t)
            t = norm.get(t, t)
            out[t] = page["revisions"][0]["slots"]["main"]["content"]
        print(f"  wikipedia batch {i // 50 + 1}/{(len(titles) + 49) // 50}", file=sys.stderr)
    return out


def js(s):
    return json.dumps(s, ensure_ascii=False)


def entry(name, feet, countries, rng, source, note):
    parts = [f"name: {js(name)}", f"feet: {feet}", f"country: {js(countries)}"]
    if rng:
        parts.append(f"range: {js(rng)}")
    parts.append(f"source: {js(source)}")
    return f"  {{ {', '.join(parts)} }}, // {note}"


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    season_titles = {title_of(s[2]) for s in SEASON}

    rows = sparql(WEEKLY_QUERY, "wikidata-weekly.json")
    cands = []
    for r in rows:
        fts = [float(x) for x in r["fts"]["value"].split("|")]
        # Two Wikidata heights that differ by more than 3%: not sure which is right.
        if max(fts) - min(fts) > max(10, 0.03 * max(fts)):
            continue
        countries = split(r["countries"]["value"])
        title = title_of(r["article"]["value"])
        if not countries or title in season_titles:
            continue
        ranges = split(r["ranges"]["value"])
        cands.append({
            "name": r["label"]["value"], "wd_ft": fts[0], "countries": countries,
            "range": ranges[0] if ranges else None, "title": title,
            "source": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"), safe="_(),'.-"),
            "links": int(r["sitelinks"]["value"]),
        })
    print(f"{len(rows)} Wikidata items, {len(cands)} with a country and one height", file=sys.stderr)

    texts = wikitexts(sorted({c["title"] for c in cands}))
    ok = []
    for c in cands:
        h = infobox_height(texts.get(c["title"], ""))
        if not h:
            continue
        feet, note = h
        if abs(feet - c["wd_ft"]) > max(10, 0.03 * c["wd_ft"]):
            continue
        if LOW <= feet <= HIGH:
            ok.append({**c, "feet": feet, "note": note})
    print(f"{len(ok)} where the Wikipedia infobox agrees with Wikidata", file=sys.stderr)

    # Walk up in steps of STEP feet. In each step, take the mountain with the most language articles.
    ok.sort(key=lambda c: (c["feet"], -c["links"]))
    chosen, used, gaps = [], set(), []
    prev = ok[0]["feet"] - 1
    while True:
        window = [c for c in ok if prev < c["feet"] <= prev + STEP and c["name"] not in used]
        if not window:
            window = [c for c in ok if c["feet"] > prev and c["name"] not in used][:1]
            if not window:
                break
            gaps.append((prev, window[0]["feet"]))
        pick = max(window, key=lambda c: (c["links"], -c["feet"]))
        chosen.append(pick)
        used.add(pick["name"])
        prev = pick["feet"]
    print(f"{len(chosen)} weekly mountains, gaps over {STEP} ft: {gaps}", file=sys.stderr)

    season_rows = {r["title"]["value"]: r for r in sparql(season_query(sorted(season_titles)), "wikidata-season.json")}
    lines = [
        "// Generated by tools/build-mountains.py. Edit that script, not this file.",
        "// Each mountain: its summit elevation in feet, its country, its range (when Wikidata has one),",
        "// and its English Wikipedia article, which is also the link on the page.",
        "// The comment on each line says how the article states the height. `name` must read correctly after \"higher than\".",
        "",
        f"// The mountain for a week: the tallest one that is not taller than the feet of the week.",
        f"// Heights are from the article's infobox, kept only when Wikidata agrees. No two neighbours are more than {STEP} ft apart.",
        "export const weekly = [",
    ]
    lines += [entry(c["name"], c["feet"], c["countries"], c["range"], c["source"], c["note"]) for c in chosen]
    lines += ["];", "", "// The mountain for a season: the same, for the feet of 4 weeks. Heights were read by hand on 2026-11-24.", "export const season = ["]
    for name, feet, source, note in SEASON:
        r = season_rows.get(title_of(source))
        if not r:
            sys.exit(f"no Wikidata item for {source}")
        ranges = split(r["ranges"]["value"])
        lines.append(entry(name, feet, split(r["countries"]["value"]), ranges[0] if ranges else None, source, note))
    lines += ["];", ""]
    (ROOT / "heights.js").write_text("\n".join(lines))


if __name__ == "__main__":
    main()
