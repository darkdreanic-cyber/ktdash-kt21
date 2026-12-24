"""Where do these words stand? Prints the book, the page and the line.

    find.py "plasma pistol"  --edition kt21
    find.py "critical damage" --book Compendium

Case, kinds of quote and spaces are levelled, and a sentence that wraps is followed down its column. The hit says where
to look: open the PDF page and see it before you believe it.
"""
import argparse
import json
import re

from common import OUT, columns, level, lined, load_books, rows


def pattern(text: str) -> re.Pattern:
    # The readers take the 0 of 0AP for an O; a space more or less must not hide a line
    out = r'[\s|]*'.join(re.escape(w) for w in level(text).split())
    out = re.sub(r'(?<![a-z])0(?=(?:ap|cp|ep)\b)', '[0o]', out)
    return re.compile((r'(?<!\w)' if re.match(r'\w', level(text)) else '') + out)


def search(text: str, edition: str | None = None, book: str | None = None):
    """(edition, book, PDF page, printed page or None, line)"""
    wanted = pattern(text)
    for b in load_books():
        if 'same_as' in b or (edition and b['edition'] != edition) or (book and book.lower() not in b['book'].lower()):
            continue
        for file in sorted((OUT / b['edition'] / b['book']).glob('p*.json')):
            n = int(file.stem[1:])
            segments = [s[:6] for s in json.loads(file.read_text(encoding='utf8'))]
            hits = [x for x in rows(segments) if wanted.search(level(x))]
            if not hits:
                for chain in columns(lined(segments)):
                    if m := wanted.search(level(' '.join(s[4] for s in chain))):
                        whole = level(' '.join(s[4] for s in chain))
                        hits.append('... ' + whole[max(m.start() - 30, 0):m.end() + 60] + ' ...')
            for x in hits:
                yield b['edition'], b['book'], n, n - b['offset'] if b.get('offset') is not None else None, x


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
    main()
