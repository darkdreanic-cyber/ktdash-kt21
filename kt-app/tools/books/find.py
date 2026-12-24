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
    # The readers take the 0 of 0AP for an O; a space more or less must not hide a line. So 0AP, OAP and 0 AP are one
    text = re.sub(r'(?<!\w)(\d+|o)\s*(ap|cp|ep)\b', r'\1 \2', level(text))
    ws = text.split()
    cost = [i + 1 < len(ws) and re.match(r'(ap|cp|ep)\b', ws[i + 1]) is not None for i in range(len(ws))]
    out = r'[\s|]*'.join('[0o]' if c and w in ('0', 'o') else re.escape(w) for w, c in zip(ws, cost))
    out += r'\b' if len(ws) > 1 and cost[-2] and re.search(r'\w$', text) else ''
    return re.compile((r'(?<!\w)' if re.match(r'\w', text) else '') + out)


def search(text: str, edition: str | None = None, book: str | None = None):
    """(edition, book, PDF page, printed page or None, line)"""
    wanted = pattern(text)
    for b in load_books():
        if 'same_as' in b or (edition and b['edition'] != edition) or (book and book.lower() not in b['book'].lower()):
            continue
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
    main()
