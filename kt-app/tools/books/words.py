"""The text layer of the publisher's PDFs with its places, for the whole-book check (check.mjs).

    words.py <output folder> <folder of PDFs, or one PDF>...

One .json for each PDF, all places in 300 dpi pixels:
    {"rule": 1, "pdf": "x.pdf", "sha256": "...", "pages": [{"page": 1, "size": [w, h], "kind": "text", "seg": [...], "words": [...]}]}
`seg` is what `layer` of common.py gives, whole pieces of a line: [x0, y0, x1, y1, text, null]. `words` are single words,
[x0, y0, x1, y1, text, size of the letters]: the cells of a narrow table stand so close that a piece of a line can hold two.
The store is the text of the books: a folder inside a repository is refused, but for `books-check`.
A PDF is read again only when its bytes or RULE changed. The PDFs are only read. Nothing here corrects a letter.
The last line says what was done, as JSON. Exit code 2: a PDF could not be read, and is named.
"""
import ctypes
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import SCALE, be_kind, kind, layer, no_network  # noqa: E402

RULE = 3  # one more when `words`, `layer` or `kind` changes: every PDF is then read again


HALF = re.compile('[\ud800-\udfff]')  # half of a character (an emoji): it cannot be stored


def write(path: Path, value) -> None:
    """Whole or not at all, on one line: `write_json` gives every number of a page a line of its own."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix('.part')
    part.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf8', newline='\n')
    os.replace(part, path)


def words(page) -> list:
    """Every word of a page. A word ends at a space, and where the next letter does not stand beside the last one."""
    import pypdfium2.raw as c
    tp = page.get_textpage()
    width, height = (round(v * SCALE) for v in page.get_size())
    l, r, b, t = (ctypes.c_double() for _ in range(4))
    out, cur, tall, raised = [], None, 0, False
    for i in range(c.FPDFText_CountChars(tp)):
        code = c.FPDFText_GetUnicode(tp, i)
        ch = chr(code) if code < 0x110000 and not 0xD800 <= code < 0xE000 else '\ufffd'
        if code == 2:  # pdfium gives U+0002 for a hyphen at a line's end
            ch = '-'
        if ch.isspace():
            cur = None
            continue
        c.FPDFText_GetCharBox(tp, i, l, r, b, t)
        x0, x1 = l.value * SCALE, r.value * SCALE
        y0, y1 = height - t.value * SCALE, height - b.value * SCALE
        # A small raised figure leads to a note and is no part of the word or the value before it
        small = ch.isdigit() and cur is not None and (y1 - y0) < 0.6 * tall and y1 < cur[3] - 0.15 * tall
        if cur and (raised != small and not (raised and ch in ',0123456789') or small and not raised):
            cur = None
        if cur and (x0 - cur[2] > 0.6 * max(cur[3] - cur[1], y1 - y0, 20) or x0 < cur[0] - 2 or y0 > cur[3] + 4 or y1 < cur[1] - 4):
            cur = None
        if cur:
            cur[0], cur[1], cur[2], cur[3] = min(cur[0], x0), min(cur[1], y0), max(cur[2], x1), max(cur[3], y1)
            cur[4] += ch
            tall = max(tall, y1 - y0)
        else:
            cur = [x0, y0, x1, y1, ch, round(c.FPDFText_GetFontSize(tp, i) * SCALE)]
            out.append(cur)
            # Beside a raised figure the height of the word before it still counts
            tall, raised = (tall, True) if small else (y1 - y0, False)
    tp.close()
    # What lies off the page is not printed. Some files draw every letter twice in the same place: a word counts once
    kept, near = [], {}
    for w in out:
        if w[2] <= 0 or w[0] >= width or w[3] <= 0 or w[1] >= height:
            continue
        same = near.setdefault(w[4], [])
        if any(abs(w[0] - o[0]) < 4 and abs(w[1] - o[1]) < 4 for o in same):
            continue
        same.append(w)
        kept.append([*(round(v) for v in w[:4]), *w[4:]])
    return kept


def read(pdf: Path) -> list:
    import pypdfium2
    doc = pypdfium2.PdfDocument(pdf)
    try:
        pages = []
        for i in range(len(doc)):
            page = doc[i]
            seg, about = layer(page)
            seg = [[*s[:4], HALF.sub('\ufffd', s[4]), s[5]] for s in seg]
            pages.append({'page': i + 1, 'size': [round(v * SCALE) for v in page.get_size()], 'kind': kind(seg, about), 'seg': seg, 'words': words(page)})
        return pages
    finally:
        doc.close()


def repository_over(folder: Path) -> Path | None:
    """The repository this folder lies in, whatever link leads there. `books-check` is made for the store, and
    `books-env` is where selftest.py works: both lie outside of every commit."""
    at = folder.resolve()
    for p in (at, *at.parents):
        if (p / '.git').exists():
            return p
        if p.name in ('books-check', 'books-env'):
            return None
    return None


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__, file=sys.stderr)
        return 2
    out, *sources = map(Path, sys.argv[1:])
    if over := repository_over(out):
        print(f'The text of a book never goes into a repository: {out} is inside {over}', file=sys.stderr)
        return 2
    be_kind()
    no_network()
    pdfs = []
    for source in sources:
        found = sorted(p for p in source.glob('*') if p.suffix.lower() == '.pdf') if source.is_dir() else [source] if source.is_file() else []
        if not found:
            print(f'No PDF: {source}', file=sys.stderr)
            return 2
        pdfs += found
    if len({p.stem.lower() for p in pdfs}) < len(pdfs):
        print('Two PDFs have the same name', file=sys.stderr)
        return 2
    start, done, kept, failed, count = time.time(), 0, 0, [], 0
    for pdf in pdfs:
        target = out / f'{pdf.stem}.json'
        sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
        try:
            old = json.loads(target.read_text(encoding='utf8'))
            if (old['rule'], old['sha256'], old['pdf']) == (RULE, sha, pdf.name):
                kept += 1
                count += len(old['pages'])
                continue
        except (OSError, ValueError, KeyError):
            pass
        try:
            pages = read(pdf)
        except Exception as e:  # a damaged file must be named, and must not stop the others
            failed.append(pdf.name)
            print(f'{pdf.name} could not be read: {e}', file=sys.stderr)
            continue
        write(target, {'rule': RULE, 'pdf': pdf.name, 'sha256': sha, 'pages': pages})
        done += 1
        count += len(pages)
    print(json.dumps({'pdfs': len(pdfs), 'read': done, 'kept': kept, 'failed': failed, 'pages': count, 'seconds': round(time.time() - start, 1)}))
    return 2 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
