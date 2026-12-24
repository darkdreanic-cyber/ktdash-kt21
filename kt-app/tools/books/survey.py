"""What is in every book: its pages, which of them have a usable text layer, its sha256. Writes books-text/books.json.

    survey.py                 every PDF; a file whose size and date are unchanged is not opened again
"""
import hashlib
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from common import BOOKS, EDITIONS, KIND_RULE, OUT, be_kind, book_name, kind, layer, load_books, offset, rows, write_json


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, 'rb') as f:
        while block := f.read(1 << 22):
            digest.update(block)
    return digest.hexdigest()


def look(file: str, known_sha: str | None = None) -> dict:
    import pypdfium2 as pdfium
    path = Path(file)
    st = path.stat()
    book = {'path': path.as_posix(), 'bytes': st.st_size, 'mtime': int(st.st_mtime), 'sha256': known_sha or sha256(path), 'rule': KIND_RULE}
    kinds, lines = [], {}
    try:
        pdf = pdfium.PdfDocument(path)
        for i in range(len(pdf)):
            try:
                page = pdf[i]
                segments, about = layer(page)
                kinds.append(kind(segments, about))
                if kinds[-1] in ('text', 'hidden'):
                    lines[i + 1] = rows(segments)
                page.close()
            except Exception as e:  # one bad page must not lose the book
                kinds.append('none')
                book.setdefault('errors', []).append(f'page {i + 1}: {e}')
        pdf.close()
    except Exception as e:
        book['errors'] = [f'cannot be opened: {e}']
    return {**book, 'pages': len(kinds), 'kinds': kinds, 'offset': offset(lines)}


def main() -> None:
    be_kind()
    files = [p for d in EDITIONS for p in sorted((BOOKS / d).rglob('*')) if p.suffix.lower() == '.pdf']
    try:
        old = {b['path']: b for b in load_books()}
    except SystemExit:
        old = {}
    same = {p: old[p.as_posix()] for p in files if p.as_posix() in old and (old[p.as_posix()]['bytes'], old[p.as_posix()]['mtime']) == (p.stat().st_size, int(p.stat().st_mtime))}
    known = {p: b for p, b in same.items() if b.get('rule') == KIND_RULE}
    todo = [p for p in files if p not in known]
    start = time.time()
    with ProcessPoolExecutor(2, initializer=be_kind) as pool:
        for p, b in zip(todo, pool.map(look, map(str, todo), [same[p]['sha256'] if p in same else None for p in todo])):
            known[p] = b
            print(f"{b['pages']:4} pages  {p.name}", flush=True)
    books, names, first = [], {}, {}
    for p in files:
        b = {k: v for k, v in known[p].items() if k != 'same_as'}
        edition = EDITIONS[p.relative_to(BOOKS).parts[0]]
        name = book_name(p)
        # Two different books of one name: the second says which folder it comes from
        if names.setdefault((edition, name), b['sha256']) != b['sha256']:
            name = book_name(Path(f'{p.stem} ({p.parent.name})'))
        b.update(edition=edition, book=name)
        if b['sha256'] in first:
            b['same_as'] = first[b['sha256']]
        else:
            first[b['sha256']] = f'{edition}/{name}'
        books.append(b)
    write_json(OUT / 'books.json', {'books': books})
    print(f'{len(books)} files, {len(todo)} opened, {time.time() - start:.0f} s')
    for e in EDITIONS.values():
        mine = [b for b in books if b['edition'] == e and 'same_as' not in b]
        k = [x for b in mine for x in b['kinds']]
        print(e, len(mine), 'different books,', len(k), 'pages:', {x: k.count(x) for x in ('text', 'hidden', 'garbled', 'none')}, 'printed page known in', sum(b['offset'] is not None for b in mine))
    for b in books:
        for err in b.get('errors', [])[:2]:
            print('!', b['book'], err, file=sys.stderr)


if __name__ == '__main__':
    main()
