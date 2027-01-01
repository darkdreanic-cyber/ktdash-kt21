"""Where do these words stand? Prints the book, the page and the line.

    find.py "plasma pistol"  --edition kt21
    find.py "critical damage" --book Compendium

Case, kinds of quote and spaces are levelled, and a sentence that wraps is followed down its column. The hit says where
to look: open the PDF page and see it before you believe it.

Ends with 0 when something was found, 1 when not, and 2 when it could not search what was asked: a book that is not read
to the end, a --book that names none, or another error. So "0 lines" never means a book was passed over.
"""
import argparse
import json
import re
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))  # also where Python is started with -I, which leaves the script's own folder out
from common import EDITIONS, OUT, columns, level, lined, load_books, rows  # noqa: E402


class Unsearchable(Exception):
    """A book that was asked for cannot be searched."""


def pattern(text: str) -> re.Pattern:
    # The readers take the 0 of 0AP for an O; a space more or less must not hide a line. So 0AP, OAP and 0 AP are one
    text = re.sub(r'(?<!\w)(\d+|o)\s*(ap|cp|ep)\b', r'\1 \2', level(text))
    ws = text.split()
    cost = [i + 1 < len(ws) and re.match(r'(ap|cp|ep)\b', ws[i + 1]) is not None for i in range(len(ws))]
    out = r'[\s|]*'.join('[0o]' if c and w in ('0', 'o') else re.escape(w) for w, c in zip(ws, cost))
    out += r'\b' if len(ws) > 1 and cost[-2] and re.search(r'\w$', text) else ''
    return re.compile((r'(?<!\w)' if re.match(r'\w', text) else '') + out)


def lacks(b: dict) -> str | None:
    """What of this book is not read. A folder alone proves nothing: read.py makes it before the first page and can be stopped at any time."""
    folder = OUT / b['edition'] / b['book']
    if not folder.is_dir():
        return 'no folder'
    there = {f.name.lower() for f in folder.iterdir()}
    gone = [n for n in range(1, b['pages'] + 1) if f'p{n:04}.json' not in there]
    return f"{len(gone)} of {b['pages']} page files are missing, such as p{gone[0]:04}.json" if gone else None


def books_to_search(edition: str | None, book: str | None) -> list[dict]:
    """The books that are searched, each once; Unsearchable when one of them is not read to the end."""
    books = load_books()
    chosen = [b for b in books if (not edition or b['edition'] == edition) and (not book or book.lower() in b['book'].lower())]
    if book and not chosen:
        raise Unsearchable(f'No such book is listed: "{book}"' + (f' in {edition}' if edition else ''))
    originals = {f"{b['edition']}/{b['book']}": b for b in books if 'same_as' not in b}
    wanted = {}
    for b in chosen:
        name = f"{b['edition']}/{b['book']}"
        if 'same_as' in b:  # a copy has no folder of its own: without --book it is passed over, with it the book it names is searched
            if not book:
                continue
            if b['same_as'] != name:
                print(f"{b['book']} is a copy of {b['same_as']}: that book is searched", file=sys.stderr)
            name = b['same_as']
        wanted[name] = originals.get(name)
    named = {(b['edition'], b['book'].lower()) for b in books}
    for e in [edition] if edition else EDITIONS.values():
        for d in sorted((OUT / e).glob('*')):
            if d.is_dir() and (e, d.name.lower()) not in named:
                print(f'{e}/{d.name}: a folder that books.json does not name, so it is not searched', file=sys.stderr)
    gaps = [f'  {name}: {why}' for name, b in wanted.items() if (why := lacks(b) if b else 'not listed in books.json')]
    if gaps:
        raise Unsearchable('\n'.join(['Not searched, as these books are not read to the end:', *gaps, 'read.py reads what is missing. --book searches one other book meanwhile.']))
    return list(wanted.values())


def search(text: str, edition: str | None = None, book: str | None = None):
    """(edition, book, PDF page, printed page or None, line)"""
    wanted = pattern(text)
    for b in books_to_search(edition, book):
        folder = OUT / b['edition'] / b['book']
        printed = json.loads((folder / 'printed.json').read_text(encoding='utf8')) if (folder / 'printed.json').exists() else {}
        for file in sorted(folder.glob('p[0-9]*.json')):
            n = int(file.stem[1:])
            if n > b['pages']:  # left by a longer file of this name; read.py takes it away
                continue
            segments = [s[:6] for s in json.loads(file.read_text(encoding='utf8'))]
            hits = [x for x in rows(segments) if wanted.search(level(x))]
            if not hits:
                for chain in columns(lined(segments)):
                    if m := wanted.search(level(' '.join(s[4] for s in chain))):
                        whole = level(' '.join(s[4] for s in chain))
                        hits.append('... ' + whole[max(m.start() - 30, 0):m.end() + 60] + ' ...')
            for x in hits:
                yield b['edition'], b['book'], n, printed.get(str(n)), x


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('words')
    ap.add_argument('--edition', choices=['kt18', 'kt21', 'kt24'])
    ap.add_argument('--book', help='only books with this in their name')
    ap.add_argument('--max', type=int, default=60)
    a = ap.parse_args()
    count, last = 0, None
    for e, b, n, printed, text in search(a.words, a.edition, a.book):
        count += 1
        if count > a.max:
            continue
        if (e, b) != last:
            print(f'{e}  {b}')
            last = e, b
        print(f"  PDF page {n}{f' (printed {printed})' if printed is not None else ''}: {text[:200]}")
    print(f'{count} lines' + (f', the first {a.max} shown' if count > a.max else ''))
    raise SystemExit(0 if count else 1)


if __name__ == '__main__':
    # 1 means "not found": no error may end with it
    try:
        main()
    except Unsearchable as e:
        print(e, file=sys.stderr)
        sys.exit(2)
    except SystemExit as e:
        if not isinstance(e.code, str):  # load_books ends with a sentence, which would mean 1
            raise
        print(e.code, file=sys.stderr)
        sys.exit(2)
    except Exception:
        traceback.print_exc()
        sys.exit(2)
