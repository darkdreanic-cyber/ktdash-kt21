"""Reads every book into books-text/<edition>/<book>/p0001.txt, Kill Team 2021 first. Can be stopped and started again.

    read.py                                    everything survey.py listed that is not read yet
    read.py --only Compendium --limit 10       the first ten unread pages of the books with that in their name
    read.py --only Shadowvaults --pages 37,60  these PDF pages

A page with a printed text layer keeps that text as it is; what the picture shows and the layer lacks is added under a
heading of its own. Every other page is drawn at 300 dpi and read on the graphics card. p0001.json holds the same
lines with their places on the page, for scripts. Nothing is corrected.
"""
import argparse
import ctypes
import json
import os
import time

from common import OUT, be_kind, layer, load_books, no_network, numbers, offset, rows, write_json

READER = 'rapid-v6'  # chosen by measure.py, 23 Dec 2026: README.md has the table
LOW = 0.8            # a number read with less confidence than this puts its page on low-confidence.tsv
ADDED = '# Not in the text layer, read from the picture:'


def committed() -> float:
    """Per cent of the memory Windows may promise that is in use: the counter '% Committed Bytes In Use'."""
    class Info(ctypes.Structure):
        _fields_ = [('cb', ctypes.c_uint32)] + [(n, ctypes.c_size_t) for n in ('total', 'limit', 'peak', 'phys', 'phys_free', 'cache', 'k', 'kp', 'kn', 'page')] + [(n, ctypes.c_uint32) for n in ('handles', 'processes', 'threads')]
    info = Info(cb=ctypes.sizeof(Info))
    ctypes.windll.psapi.GetPerformanceInfo(ctypes.byref(info), info.cb)
    return 100 * info.total / info.limit


def wait_for_memory() -> None:
    while (now := committed()) > 75:
        print(f'{now:.0f} % of the memory is promised: waiting a minute', flush=True)
        time.sleep(60)


def only_one() -> None:
    import psutil
    lock = OUT / 'read.pid'
    if lock.exists():
        old = int(lock.read_text() or 0)
        if old != os.getpid() and psutil.pid_exists(old) and 'python' in psutil.Process(old).name().lower():
            raise SystemExit(f'read.py is running already, process {old}')
    lock.write_text(str(os.getpid()))


def page_job(job):
    """In the drawing process: the layer of a page that has a printed one, and the page as a picture."""
    import readers
    file, n, kind = job
    img = readers._render((file, n, False))
    printed = []
    if kind == 'text':
        page = readers._open['pdf'][n - 1]
        printed = layer(page)[0]
        page.close()
    return printed, img


def done_pages(folder, sha: str) -> dict[int, dict]:
    file = folder / 'pages.jsonl'
    if not file.exists():
        return {}
    out = {}
    for text in file.read_text(encoding='utf8').splitlines():
        try:
            p = json.loads(text)
        except ValueError:  # the last line of a run that was cut off
            continue
        if p['sha256'] == sha:
            out[p['page']] = p
    if not out:
        file.unlink()  # another file stood under this name
    return out


def touches(s: list, others: list) -> bool:
    return any(min(s[2], o[2]) > max(s[0], o[0]) and min(s[3], o[3]) - max(s[1], o[1]) > 0.2 * (s[3] - s[1]) for o in others)


def save(folder, book: dict, n: int, kind: str, printed: list, got: list | None, reader: str, seconds: float) -> dict:
    added = [s for s in got or [] if not touches(s, printed)] if kind == 'text' else []
    main = printed if kind == 'text' else got or []
    read = added if kind == 'text' else main
    sure = [s for s in read if s[5] is not None]
    chars = sum(len(s[4]) for s in sure)
    about = {
        'page': n, 'method': 'text layer' if kind == 'text' else 'reader' if got is not None else 'not drawn', 'reader': reader if sure else None,
        'confidence': round(sum(s[5] * len(s[4]) for s in sure) / chars, 3) if chars else None,
        'weak_numbers': sum(s[5] < LOW and bool(numbers(s[4])) for s in sure), 'lines': len(main), 'added': len(added), 'seconds': round(seconds, 2), 'sha256': book['sha256'],
    }
    how = 'its own text layer' if kind == 'text' else f'{reader}, confidence {about["confidence"]}'
    if kind in ('hidden', 'garbled'):
        how += f' (the {"old OCR" if kind == "hidden" else "garbled"} layer of the file was not used)'
    text = [f'# {book["book"]}, PDF page {n}, read from {how}', *rows(main)]
    if added:
        text += [ADDED, *rows(added)]
    (folder / f'p{n:04}.txt').write_text('\n'.join(text) + '\n', encoding='utf8', newline='\n')
    write_json(folder / f'p{n:04}.json', [[*s, 'added'] if s in added else s for s in main + added])
    with open(folder / 'pages.jsonl', 'a', encoding='utf8', newline='\n') as f:
        f.write(json.dumps(about) + '\n')
    return about


def finish(folder, book: dict) -> None:
    """When the last page of a book is read: which printed page is which, from the lone numbers on its pages."""
    pages = {}
    for n in range(1, book['pages'] + 1):
        pages[n] = [s[4] for s in json.loads((folder / f'p{n:04}.json').read_text(encoding='utf8'))]
    found = offset(pages)
    books = load_books()
    for b in books:
        if b['sha256'] == book['sha256']:
            b['offset'] = found
    write_json(OUT / 'books.json', {'books': books})


def low_list(books: list[dict]) -> int:
    low = []
    for b in books:
        for p in done_pages(OUT / b['edition'] / b['book'], b['sha256']).values() if (OUT / b['edition'] / b['book']).exists() else []:
            if p['confidence'] is not None and (p['confidence'] < 0.9 or p['weak_numbers']):
                low.append((p['confidence'], p['weak_numbers'], b['edition'], b['book'], p['page']))
    lines = ['edition\tbook\tpage\tconfidence\tnumbers read below 0.8']
    lines += [f'{e}\t{b}\t{n}\t{c}\t{w}' for c, w, e, b, n in sorted(low, key=lambda x: (x[0] >= 0.9, -x[1], x[0]))]
    (OUT / 'low-confidence.tsv').write_text('\n'.join(lines) + '\n', encoding='utf8', newline='\n')
    return len(low)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--only', help='books with this in their name')
    ap.add_argument('--limit', type=int, help='read at most this many pages')
    ap.add_argument('--pages', help='only these PDF pages, such as 37,54-56')
    ap.add_argument('--batch', type=int, default=4)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    only_one()
    be_kind()
    from collections import deque
    from concurrent.futures import ProcessPoolExecutor
    books = [b for b in load_books() if 'same_as' not in b]
    chosen = [b for b in books if not a.only or a.only.lower() in b['book'].lower()]
    if not chosen:
        raise SystemExit(f'no book has "{a.only}" in its name')
    wanted = {n for part in a.pages.split(',') for lo, _, hi in [part.partition('-')] for n in range(int(lo), int(hi or lo) + 1)} if a.pages else None
    todo = []
    for b in chosen:
        have = done_pages(OUT / b['edition'] / b['book'], b['sha256'])
        todo.append((b, [n for n in range(1, b['pages'] + 1) if n not in have and (wanted is None or n in wanted)]))
    left = sum(len(p) for _, p in todo)
    print(f'{len(chosen)} books, {left} pages to read, process {os.getpid()}', flush=True)
    reader, start, count, room = None, time.time(), 0, a.limit if a.limit is not None else left
    if min(left, room):
        no_network()
        from readers import READERS
        reader = READERS[READER]()
    with ProcessPoolExecutor(1, initializer=be_kind) as pool:
        for b, pages in todo:
            pages = pages[:room - count]
            if not pages:
                continue
            wait_for_memory()
            folder = OUT / b['edition'] / b['book']
            folder.mkdir(parents=True, exist_ok=True)
            waiting: deque = deque()
            rest = iter(pages)

            def more():
                while len(waiting) < a.batch + 4 and (n := next(rest, None)) is not None:
                    waiting.append((n, pool.submit(page_job, (b['path'], n, b['kinds'][n - 1]))))
            more()
            began = time.time()
            while waiting:
                batch = [waiting.popleft() for _ in range(min(a.batch, len(waiting)))]
                got = [(n, *f.result()) for n, f in batch]
                more()
                drawn = [g for g in got if g[2] is not None]
                t = time.perf_counter()
                read = dict(zip([g[0] for g in drawn], reader.read([g[2] for g in drawn]))) if drawn else {}
                each = (time.perf_counter() - t) / max(len(drawn), 1)
                for n, printed, _ in got:
                    save(folder, b, n, b['kinds'][n - 1], printed, read.get(n), reader.name, each)
                count += len(got)
                write_json(OUT / 'progress.json', {'process': os.getpid(), 'pages_read_in_this_run': count, 'of': min(left, room), 'book': f"{b['edition']}/{b['book']}", 'minutes': round((time.time() - start) / 60, 1)})
            if len(done_pages(folder, b['sha256'])) == b['pages']:
                finish(folder, b)
            print(f"{b['edition']} {b['book']}: {len(pages)} pages, {time.time() - began:.0f} s", flush=True)
    low = low_list(books)
    print(f'{count} pages read in {(time.time() - start) / 60:.1f} minutes; {low} pages on low-confidence.tsv')
    (OUT / 'read.pid').unlink(missing_ok=True)


if __name__ == '__main__':
    main()
