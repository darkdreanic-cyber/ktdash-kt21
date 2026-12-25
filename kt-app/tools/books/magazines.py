"""Finds the pages of Lawrence's White Dwarf and Warhammer Visions issues that name a faction or a model, for pictures.py to pull.

    magazines.py --read             how often each name of the list below stands on each page. Can be stopped and started again
    magazines.py --list CHAOS       the best pages for a faction or a model, into wanted-CHAOS.json
    pictures.py --wanted CHAOS      pulls the pictures of those pages
    magazines.py --sheets CHAOS     shortlist sheets of them

The issues are only read. Everything goes to books-pictures/magazines/, and no text of a page is stored there or anywhere:
only the counts. README.md has the rest.
"""
import argparse
import hashlib
import json
import os
import re
import time
from pathlib import Path

from common import be_kind, no_network, write_json
from pictures import OUT, SMALL, begin, draw_sheets, file_name, last_on_sheet, load, only_one, pictures_of, size_of, store, unlock, wanted_file

FROM = Path(os.environ.get('KTDASH_MAGAZINES', 'J:/40k/Magazines/White Dwarf'))
MADE = OUT / 'magazines'
PAGES = 'pages.jsonl'
# One picture for each page, print and all. The list is made by hand: the name of a file does not tell
SCANS = {f'wd-{n}' for n in (500, 508, *range(520, 528))}

# Whole words, any case. A name added here makes every issue be read again
FACTIONS = {
    'CHAOS': 'legionaries|plague marines?|nemesis claw|blooded|traitor guard|fellgors?|warp ?coven|rubric marines?|goremongers?|khorne berzerkers?|chaos cultists?|chaos cults?|gellerpox|murderwing|chaos space marines?|night lords|death guard|thousand sons|world eaters',
    'AEL': 'blades of khaine|howling banshees?|striking scorpions?|dire avengers?|corsairs?|voidscarred|hand of the archon|kabalites?|mandrakes?|void-?dancers?|harlequins?|craftworlds?|drukhari|dark eldar|wyches|aeldari|exodites?',
    'TAU': "pathfinders?|farstalkers?|kroot|vespids?|stealth (?:battle)?suits?|fire warriors?|t[’']?au empire|crisis battlesuits?",
    'TYR': 'raveners?|wyrmblade|brood brothers?|brood coven|genestealer cults?|neophyte hybrids?|acolyte hybrids?|genestealers?|termagants?|hormagaunts?|tyranid warriors?|tyranids',
    'VOT': 'hearthkyn|hernkyn|yaegirs?|leagues of votann|votann|einhyr|salvagers',
    # Only for the point taken off a page that shows another faction
    'IMP': 'novitiates|kasrkin|death korps|hunter clade|space marines?|exaction squad|battleclade|celestian insidiants|elucidian starstriders|navy breachers|inquisitorial agents|legion of the damned|ratlings|sanctifiers|tempestus aquilons?|wolf scouts',
    'ORK': 'kommandos?|nobz|wrecka',
    'NEC': 'hierotek|canoptek|necrons?',
}
MODELS = {
    'daemonette': 'daemonettes?', 'plaguebearer': 'plaguebearers?', 'black-shield': 'black ?shields?', 'deathwatch-terminator': 'deathwatch terminators?',
    'deathwatch': 'deathwatch', 'cultist': 'chaos cultists?', 'sister-heavy': 'battle sisters?|retributors?', 'tactical': 'tactical (?:squad|marine)s?',
    'plague-marine': 'plague marines?', 'blue-horror': 'blue horrors?', 'brimstone': 'brimstone', 'sniper': 'sanctus|snipers?', 'gretchin': 'gretchin|grots',
    'ripper': 'ripper swarms?|rippers', 'gadriel': 'gadriel', 'chairon': 'chairon', 'loota': 'lootas?', 'deathleaper': 'deathleaper', 'dalathrust': 'dalathrust', 'twinflame': 'twinflame',
}
WORDS = {**FACTIONS, **MODELS, 'KT': 'kill ?teams?'}
WORDS_SHA = hashlib.sha256(json.dumps(WORDS).encode()).hexdigest()[:12]


# ---------------------------------------------------------------- the issues

def pdfs(folder: str) -> list[Path]:
    if not (FROM / folder).is_dir():
        raise SystemExit(f'{FROM / folder}: this folder is missing')
    return sorted(p for p in (FROM / folder).iterdir() if p.suffix.lower() == '.pdf')


def find_issues() -> dict[str, tuple[str, Path]]:
    """{'wd-468': ('white-dwarf', its file)}: one file for each issue, the better copy where there are several."""
    def best(files: list[Path], pattern: str, numbers: range, short: str, source: str, *marks) -> None:
        found: dict[int, list[Path]] = {}
        for p in files:
            m = re.search(pattern, p.name)
            if m and int(m['n']) in numbers:
                found.setdefault(int(m['n']), []).append(p)
        for n in sorted(found):
            issues[f'{short}-{n:03}'] = source, max(found[n], key=lambda p: [mark(p.name) for mark in marks])

    issues: dict[str, tuple[str, Path]] = {}
    best(pdfs('400-499') + pdfs('500-NOW (Current Era)'), r'^White Dwarf (?P<n>\d+)(?!\d)', range(400, 528), 'wd', 'white-dwarf',
         lambda name: 'WH+' in name, lambda name: '[OEF]' in name or name.endswith('WH+ .pdf'))
    best(pdfs('Warhammer Visions'), r'^Warhammer Visions (?P<n>\d+)', range(1, 31), 'visions', 'visions')
    best(pdfs('Warhammer Weekly 001 - 131'), r'(?:Issue|Weekly) (?P<n>\d+)', range(1, 132), 'weekly', 'weekly',
         lambda name: 'Issue' in name, lambda name: 'Game Board' not in name)
    best(pdfs('Unsorted/WD'), r'^WH\+ White Dwarf (?P<n>\d+)', range(284, 400), 'wd', 'white-dwarf')
    return issues


def is_old(issue: str) -> bool:
    return issue.startswith('wd-') and int(issue[3:]) < 400


# ---------------------------------------------------------------- --read

_patterns = {key: re.compile(rf'\b(?:{names})\b', re.I) for key, names in WORDS.items()}


def read_issue(issue: str, file: str) -> list[dict]:
    """In a worker: a line for each page, and the line that closes the issue. Of the text nothing leaves this function but counts."""
    import pypdfium2 as pdfium
    pdf = pdfium.PdfDocument(file)
    lines = []
    for n in range(1, len(pdf) + 1):
        line = {'issue': issue, 'page': n}
        try:
            page = pdf[n - 1]
            text = re.sub(r'\s+', ' ', page.get_textpage().get_text_range())
            sizes = []
            for obj, _ in pictures_of(page):
                try:
                    sizes.append(size_of(obj))
                except ValueError:  # a picture without a size: pictures.py names it when the page is pulled
                    pass
            line |= {'letters': sum(ch.isalpha() for ch in text), 'pictures': sum(max(s) >= SMALL for s in sizes),
                     'large': sum(max(s) >= 900 and min(s) >= 500 for s in sizes),
                     'names': {key: count for key, pattern in _patterns.items() if (count := len(pattern.findall(text)))}}
            page.close()
        except pdfium.PdfiumError:
            line['not_loaded'] = True
        lines.append(line)
    pdf.close()
    return lines + [{'issue': issue, 'file': Path(file).name, 'size': os.path.getsize(file), 'words': WORDS_SHA, 'pages': len(lines), 'done': True}]


def what_was_read(issues: dict) -> dict[str, list[dict]]:
    """The lines of every issue that need not be read again. Without its closing line an issue was cut off in the middle."""
    by_issue: dict[str, list[dict]] = {}
    for line in load(MADE, PAGES):
        by_issue.setdefault(line['issue'], []).append(line)
    kept = {}
    for issue, lines in by_issue.items():
        last = lines[-1]
        if issue in issues and last.get('done') and last['words'] == WORDS_SHA and last['size'] == issues[issue][1].stat().st_size:
            kept[issue] = lines
    return kept


def read() -> int:
    from collections import deque
    from concurrent.futures import ProcessPoolExecutor
    issues = find_issues()
    MADE.mkdir(parents=True, exist_ok=True)
    only_one()
    start, kept = time.time(), what_was_read(issues)
    todo = [i for i in issues if i not in kept]
    print(f'{len(issues)} issues, {len(todo)} to read, process {os.getpid()}', flush=True)
    old = sum(map(is_old, issues))
    count = {short: sum(i.startswith(short) for i in issues) for short in ('wd', 'visions', 'weekly')}
    print(f'{count["wd"] - old} White Dwarf from 400 on, {count["visions"]} Visions, {count["weekly"]} weekly, {old} White Dwarf before 400', flush=True)
    bad = 0
    store(MADE, [line for i in issues if i in kept for line in kept[i]], PAGES)
    if todo:
        with ProcessPoolExecutor(2, initializer=begin, initargs=([],)) as pool, open(MADE / PAGES, 'a', encoding='utf8', newline='\n') as out:
            waiting, rest = deque(), iter(todo)

            def more():
                while len(waiting) < 4 and (i := next(rest, None)):
                    waiting.append((i, pool.submit(read_issue, i, str(issues[i][1]))))
            more()
            for k in range(1, len(todo) + 1):
                issue, job = waiting.popleft()
                try:
                    lines = job.result()
                except Exception as e:  # one bad file must not lose the others
                    print(f'  CANNOT BE READ {issue}: {e}', flush=True)
                    bad += 1
                    lines = []
                more()
                if lines:
                    out.write(''.join(json.dumps(line) + '\n' for line in lines))
                    out.flush()
                    kept[issue] = lines
                if k % 25 == 0 or k == len(todo):
                    print(f'{k}/{len(todo)} {issue}, {time.time() - start:.0f} s', flush=True)
        store(MADE, [line for i in issues if i in kept for line in kept[i]], PAGES)  # in the order of the issues, whatever was read when
    for issue in kept:
        if lost := [line['page'] for line in kept[issue] if 'not_loaded' in line]:
            bad += len(lost)
            print(f'  PAGES THAT DO NOT LOAD {issue}: {", ".join(map(str, lost))}')
    print(f'{len(todo)} issues read in this run, {sum(lines[-1]["pages"] for lines in kept.values())} pages in all, {(time.time() - start) / 60:.1f} minutes')
    unlock()
    return 1 if bad else 0


# ---------------------------------------------------------------- --list

def all_read(issues: dict) -> dict[str, list[dict]]:
    kept = what_was_read(issues)
    if missing := len(issues) - len(kept):
        raise SystemExit(f'{missing} of {len(issues)} issues are not read, or not with the names of today: run magazines.py --read')
    return {i: kept[i][:-1] for i in issues}


def score(key: str, lines: list[dict], i: int) -> int:
    """How good a page is: `lines` are those of its issue, `i` counts from 0."""
    names = lines[i].get('names', {})
    if key in MODELS:
        others = 0
    else:
        others = sum(k in names for k in FACTIONS if k != key)
    near = any('KT' in line.get('names', {}) for line in lines[max(0, i - 1):i + 2])
    return min(names.get(key, 0), 5) + 3 * near + min(lines[i].get('large', 0), 3) - others


def make_list(key: str, pages: int, per_issue: int, around: bool, old: bool, scans: bool) -> int:
    issues = find_issues()
    read_lines = all_read(issues)
    enough = 'pictures' if key in MODELS else 'large'
    found, left = [], {}
    for issue, lines in read_lines.items():
        for i, line in enumerate(lines):
            if key not in line.get('names', {}):
                continue
            why = 'before 400 (--old)' if is_old(issue) and not old else 'scanned (--scans)' if issue in SCANS and not scans else \
                f'without a {"large " * (enough == "large")}picture (--around)' if not around and not line[enough] else None
            if why:
                left[why] = left.get(why, 0) + 1
            else:
                found.append((-score(key, lines, i), issue, line['page']))
    kept: dict[str, list[int]] = {}
    cut: dict[str, dict[str, int]] = {'--per-issue': {}, '--pages': {}}
    for _, issue, page in sorted(found):
        full = '--per-issue' if len(kept.get(issue, [])) >= per_issue else '--pages' if sum(map(len, kept.values())) >= pages else None
        if full:
            cut[full][issue] = cut[full].get(issue, 0) + 1
        else:
            kept.setdefault(issue, []).append(page)
    best = sum(map(len, kept.values()))
    if around:
        for issue, some in kept.items():
            beside = {n + d for n in some for d in (-1, 1)} & set(range(1, len(read_lines[issue]) + 1))
            some += sorted(beside - set(some))
    write_json(wanted_file(key), [{'source': issues[i][0], 'book': i, 'path': issues[i][1].as_posix(), 'pages': some} for i, some in kept.items()])
    print(f'{key}: {len(found) + sum(left.values())} pages name it, ' + ''.join(f'{n} left out as {why}, ' for why, n in left.items()) + f'{best} kept' + (f', {sum(map(len, kept.values()))} with those beside them' if around else '') + f', in {len(kept)} issues')
    for option, by_issue in cut.items():
        if by_issue:
            print(f'cut off by {option}: ' + ', '.join(f'{i} ({n})' for i, n in sorted(by_issue.items())))
    return 0


# ---------------------------------------------------------------- --sheets

def half_black(img) -> bool:
    """A background drawn over two pages, of which this page shows one: the other half of it is black."""
    import numpy as np
    dark = np.asarray(img.convert('L').resize((64, 32))) < 24
    return max(float(part.mean()) for part in (dark[:, :30], dark[:, 34:], dark[:15], dark[17:])) > 0.95


def background(img) -> bool:
    return last_on_sheet(img) or half_black(img)


def best_first(key: str, books: list[dict]) -> list[tuple[dict, int]]:
    """Every page of a list. A list written by hand under a name of its own stays in its order."""
    pages = [(b, n) for b in books for n in b['pages']]
    if key not in WORDS:
        return pages
    by_issue: dict[str, list[dict]] = {}
    for line in load(MADE, PAGES):
        if 'page' in line:
            by_issue.setdefault(line['issue'], []).append(line)

    def rank(item):
        lines, n = by_issue.get(item[0]['book'], []), item[1]
        return (key not in lines[n - 1].get('names', {}), -score(key, lines, n - 1)) if n <= len(lines) else (True, 0)
    return sorted(pages, key=rank)


def make_sheets(key: str, longer: int | None) -> int:
    books = json.loads(wanted_file(key).read_text(encoding='utf8'))
    items, foot, seen, missing = [], [], set(), []
    records = {}
    for b in books:
        records[b['book']] = load(OUT / b['source'] / b['book'])
        looked = {n for r in records[b['book']] for n in r.get('looked', [])}
        if not set(b['pages']) <= looked:
            missing.append(b['book'])
    for b, n in best_first(key, books):
        for r in records[b['book']]:
            if r.get('page') != n or 'digest' not in r or r['digest'] in seen:
                continue
            seen.add(r['digest'])
            w, h = r['width'], r['height']
            if max(w, h) >= longer if longer else w >= 900 and h >= 600 and w >= 0.8 * h:
                at = r.get('copy_of', f'{b["book"]}/{file_name(r)}')
                items.append((str(OUT / b['source'] / at), [f'{b["book"]} p{n} no. {r["number"]}', f'{w}x{h}'] + ([f'= {at[:-4]}'] if 'copy_of' in r else [])))
            elif b['book'] in SCANS:
                foot.append(f'{b["book"]} p{n}')
    folder = MADE / f'sheets-{key}'
    folder.mkdir(parents=True, exist_ok=True)
    count = draw_sheets(str(folder), f'{key}, the best pages first', items, background, foot)
    print(f'{key}: {len(items)} of {len(seen)} pictures on {count} sheets in {folder.as_posix()}')
    if foot:
        print(f'scanned pages left out because of their shape: {", ".join(foot)}')
    if missing:
        print(f'NOT PULLED TO THE END: {", ".join(missing)}. Run pictures.py --wanted {key}')
    return 1 if missing else 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    what = ap.add_mutually_exclusive_group(required=True)
    what.add_argument('--read', action='store_true', help='go through the text of every issue')
    what.add_argument('--list', metavar='KEY', choices=[k for k in WORDS if k != 'KT'], help='rank the pages for one of: ' + ', '.join(k for k in WORDS if k != 'KT'))
    what.add_argument('--sheets', metavar='KEY', help='draw the pictures of a list')
    ap.add_argument('--pages', type=int, default=100, help='with --list: at most this many pages (100)')
    ap.add_argument('--per-issue', type=int, default=8, help='with --list: at most this many of one issue (8)')
    ap.add_argument('--around', action='store_true', help='with --list: the page before and after each too, and pages without a large picture')
    ap.add_argument('--old', action='store_true', help='with --list: White Dwarf 284 to 399 too')
    ap.add_argument('--scans', action='store_true', help='with --list: the ten scanned issues too, which give whole pages')
    ap.add_argument('--from', type=int, dest='longer', metavar='N', help='with --sheets: any shape with N pixels or more on the longer side')
    a = ap.parse_args()
    be_kind()
    no_network()
    if a.read:
        return read()
    if a.list:
        return make_list(a.list, a.pages, a.per_issue, a.around, a.old, a.scans)
    return make_sheets(a.sheets, a.longer)


if __name__ == '__main__':
    raise SystemExit(main())
