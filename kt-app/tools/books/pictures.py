"""Pulls every picture out of Lawrence's PDFs at its own size, into books-pictures/<source>/<book>/. Can be stopped and started again.

    pictures.py                 both folders of free PDFs, in full
    pictures.py --only nobz     only books with that in their name; the rule books on J: are looked at only this way
    pictures.py --wanted CHAOS  only the pages of the magazines that magazines.py --list CHAOS chose

Each picture is a PNG in sRGB with its transparency; pictures.jsonl says where it stands and what it is a copy of;
sheet-1.jpg and on show the whole book at a glance. The PDFs are only read. README.md has the rest.
"""
import argparse
import ctypes
import hashlib
import io
import json
import os
import re
import time
from pathlib import Path

from common import BOOKS, EDITIONS, WORKSPACE, be_kind, book_name, no_network

RULE = 1          # one more when a picture would now come out otherwise: every book is then pulled again
SMALL = 300       # a picture with a longer side under this is only counted
TOO_FAR = 25      # of 255: a profile picture that differs more than this from pdfium's own is not trusted
PER_SHEET, ACROSS, CELL = 50, 10, 240
PROFILE = 'C:/Windows/System32/spool/drivers/color/CoatedFOGRA39.icc'

FROM = Path(os.environ.get('KTDASH_PICTURE_SOURCES', WORKSPACE))
OUT = Path(os.environ.get('KTDASH_BOOKS_PICTURES', WORKSPACE / 'books-pictures'))
SOURCES = {'kt24-free': FROM / 'Kill Team 2024', 'wh40k-free': FROM / 'Warhammer 40,000'}
LOCK = OUT / 'pictures.pid'
MAGAZINES = {'white-dwarf', 'visions', 'weekly'}  # sources that are pulled by page, from the lists of magazines.py
SPOOL = OUT / 'spool'  # finished pictures wait here until it is known whether they are a copy


# ---------------------------------------------------------------- in the two worker processes

_seen: set[tuple[str, str]] = set()
_open: dict = {}
_made: dict[str, tuple[str, bool, str]] = {}  # what came out before of the same picture: every book has the same backgrounds


def begin(known: list[tuple[str, str]]) -> None:
    import multiprocessing
    import threading
    # When the main process is killed nobody tells its helpers: each waits for that itself, or it stays for good
    main_process = multiprocessing.parent_process()
    threading.Thread(target=lambda: (main_process.join(), os._exit(1)), daemon=True).start()
    be_kind()
    no_network()
    _seen.update(known)


def times(a: tuple, b: tuple) -> tuple:
    """The matrix that does a first, then b."""
    return (a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
            a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5])


def matrix(obj) -> tuple:
    import pypdfium2.raw as c
    m = c.FS_MATRIX()
    if not c.FPDFPageObj_GetMatrix(obj, m):
        raise ValueError('no matrix')
    return m.a, m.b, m.c, m.d, m.e, m.f


def pictures_of(page):
    """Every picture object of the page with its matrix on the page, in the order of the page; form objects are gone into."""
    import pypdfium2.raw as c

    def walk(count, get, outer):
        for i in range(count):
            obj = get(i)
            what = c.FPDFPageObj_GetType(obj)
            if what == c.FPDF_PAGEOBJ_IMAGE:
                yield obj, times(matrix(obj), outer)
            elif what == c.FPDF_PAGEOBJ_FORM:
                yield from walk(c.FPDFFormObj_CountObjects(obj), lambda k, form=obj: c.FPDFFormObj_GetObject(form, k), times(matrix(obj), outer))
    yield from walk(c.FPDFPage_CountObjects(page), lambda k: c.FPDFPage_GetObject(page, k), (1, 0, 0, 1, 0, 0))


def size_of(obj) -> tuple[int, int]:
    import pypdfium2.raw as c
    w, h = ctypes.c_uint(), ctypes.c_uint()
    if not c.FPDFImageObj_GetImagePixelSize(obj, w, h) or not w.value or not h.value:
        raise ValueError('no size')
    return w.value, h.value


def from_pdfium(pdf, page, obj, w: int, h: int):
    """pdfium's own picture of the object at its own size, RGBA: the mask becomes the alpha. The object is put back as it was."""
    import pypdfium2.raw as c
    from PIL import Image
    old = c.FS_MATRIX()
    c.FPDFPageObj_GetMatrix(obj, old)
    c.FPDFPageObj_SetMatrix(obj, c.FS_MATRIX(w, 0, 0, h, 0, 0))
    try:
        bitmap = c.FPDFImageObj_GetRenderedBitmap(pdf, page, obj)
    finally:
        c.FPDFPageObj_SetMatrix(obj, old)
    if not bitmap:
        raise ValueError('pdfium gives no picture')
    try:
        size = c.FPDFBitmap_GetWidth(bitmap), c.FPDFBitmap_GetHeight(bitmap)
        kind, stride = c.FPDFBitmap_GetFormat(bitmap), c.FPDFBitmap_GetStride(bitmap)
        if kind != c.FPDFBitmap_BGRA:
            raise ValueError(f'pdfium gives a bitmap of kind {kind}')
        if size != (w, h):
            raise ValueError(f'pdfium gives {size[0]}x{size[1]} for {w}x{h}')
        return Image.frombytes('RGBA', size, ctypes.string_at(c.FPDFBitmap_GetBuffer(bitmap), stride * h), 'raw', 'BGRA', stride)
    finally:
        c.FPDFBitmap_Destroy(bitmap)


def cmyk_jpeg(page, obj) -> bytes | None:
    """The stored JPEG, if it is one in plain CMYK without a profile."""
    import pypdfium2.raw as c
    about = c.FPDF_IMAGEOBJ_METADATA()
    if not c.FPDFImageObj_GetImageMetadata(obj, page, about) or about.colorspace != c.FPDF_COLORSPACE_DEVICECMYK:
        return None
    name = ctypes.create_string_buffer(64)
    if c.FPDFImageObj_GetImageFilterCount(obj) != 1 or not c.FPDFImageObj_GetImageFilter(obj, 0, name, 64) or name.value != b'DCTDecode':
        return None
    data = ctypes.create_string_buffer(n := c.FPDFImageObj_GetImageDataRaw(obj, None, 0))
    c.FPDFImageObj_GetImageDataRaw(obj, data, n)
    return data.raw


def to_srgb(cmyk):
    from PIL import ImageCms
    if 'profile' not in _open:
        _open['profile'] = ImageCms.buildTransform(PROFILE, ImageCms.createProfile('sRGB'), 'CMYK', 'RGB', ImageCms.Intent.RELATIVE_COLORIMETRIC, ImageCms.Flags.BLACKPOINTCOMPENSATION)
    return ImageCms.applyTransform(cmyk, _open['profile'])


def nearest_way(cmyk, seen) -> tuple[bool, float]:
    """Pillow turns every CMYK JPEG round when it opens it, whether it is stored inverted or not, and the file does not
    say which is right. So both ways are compared with pdfium's picture: is it the one turned back, and how far off is it?"""
    import numpy as np
    from PIL import ImageChops
    step = max(1, max(cmyk.size) // 400)
    box = (0, 0, cmyk.width // step * step, cmyk.height // step * step)
    few = cmyk.crop(box).reduce(step)
    truth = np.asarray(seen.crop(box).convert('RGB').reduce(step), dtype=float)
    solid = np.asarray(seen.getchannel('A').crop(box).reduce(step)) >= 250
    if not solid.any():
        return False, 255.0
    off = [float(np.abs(np.asarray(to_srgb(x), dtype=float) - truth)[solid].mean()) for x in (few, ImageChops.invert(few))]
    return off[1] < off[0], min(off)


def finished(seen, raw: bytes | None):
    """The picture as it is written, and which way its colour was made: from pdfium's picture and the stored CMYK JPEG, if it is one."""
    from PIL import Image, ImageChops
    w, h = seen.size
    how, img, alpha = 'pdfium', seen.convert('RGB'), seen.getchannel('A')
    if raw:
        try:
            cmyk = Image.open(io.BytesIO(raw))
            cmyk.load()
            if cmyk.mode != 'CMYK' or cmyk.size != (w, h):
                raise ValueError(f'the JPEG is {cmyk.mode} {cmyk.width}x{cmyk.height}')
            plain, off = nearest_way(cmyk, seen)
            if off > TOO_FAR:
                how = f'pdfium, because the profile is {off:.0f} of 255 off'
            else:
                img = to_srgb(ImageChops.invert(cmyk) if plain else cmyk)
                how = f'profile, stored {"plainly" if plain else "inverted"}, {off:.0f} of 255 from pdfium'
        except (OSError, ValueError) as e:
            how = f'pdfium, because the JPEG could not be opened: {e}'
    if alpha.getextrema()[0] < 255:
        img.putalpha(alpha)
    return img, how


def covers(page, m: tuple) -> bool:
    left, bottom, right, top = page.get_bbox()
    xs = [m[4] + a * m[0] + b * m[2] for a in (0, 1) for b in (0, 1)]
    ys = [m[5] + a * m[1] + b * m[3] for a in (0, 1) for b in (0, 1)]
    wide, high = min(max(xs), right) - max(min(xs), left), min(max(ys), top) - max(min(ys), bottom)
    return wide > 0 and high > 0 and wide * high >= 0.9 * (right - left) * (top - bottom)


def page_job(file: str, source: str, n: int, have: set[int], scans: bool) -> tuple[int, int, list[dict], str | None]:
    """One page: how many pictures it has, how many are small, a record for each other one that is not in `have`, and what went wrong with the page."""
    import pypdfium2 as pdfium
    records, small, number = [], 0, 0
    try:
        if _open.get('file') != file:
            if 'pdf' in _open:
                _open.pop('pdf').close()
            _open.update(pdf=pdfium.PdfDocument(file), file=file)
        pdf = _open['pdf']
        page = pdf[n - 1]
        for number, (obj, m) in enumerate(pictures_of(page), 1):
            about = {'page': n, 'number': number}
            try:
                w, h = size_of(obj)
                if max(w, h) < SMALL:
                    small += 1
                    continue
                if number in have:
                    continue
                turned = abs(m[1]) + abs(m[2]) > 0.02 * (abs(m[0]) + abs(m[3])) or page.get_rotation() != 0
                about.update(width=w, height=h, mirrored=m[0] * m[3] - m[1] * m[2] < 0, turned=turned)
                if scans and covers(page, m):
                    records.append(about | {'covers_page': True})
                    continue
                seen, raw = from_pdfium(pdf, page, obj, w, h), cmyk_jpeg(page, obj)
                key = hashlib.sha256(f'{w} {h} '.encode() + seen.tobytes() + (raw or b'')).hexdigest()
                img = None
                if key not in _made or (source, _made[key][0]) not in _seen:
                    img, how = finished(seen, raw)
                    _made[key] = hashlib.sha256(f'{img.mode} {w} {h} '.encode() + img.tobytes()).hexdigest(), img.mode == 'RGBA', how
                digest, clear, how = _made[key]
                about.update(transparent=clear, colour=how, digest=digest)
                if (source, digest) not in _seen:
                    waiting = SPOOL / f'{digest}-{os.getpid()}.png'
                    part = waiting.with_suffix('.part')
                    img.save(part, 'PNG', compress_level=4)
                    os.replace(part, waiting)
                    _seen.add((source, digest))
                    about['spool'] = str(waiting)
                records.append(about)
            except Exception as e:  # one bad picture must not lose the book
                if number not in have:
                    records.append(about | {'unreadable': str(e) or type(e).__name__})
        page.close()
    except Exception as e:
        return number, small, records, str(e) or type(e).__name__
    return number, small, records, None


def last_on_sheet(img) -> bool:
    """Near-plain textures and long strips: most of what a PDF holds, so they stand at the end of the sheet."""
    import numpy as np
    if img.width > 3 * img.height:
        return True
    small = img.convert('RGBA').resize((32, 32))
    a = np.asarray(small, dtype=float)
    solid = a[..., 3] > 128
    return not solid.any() or float(a[..., :3][solid].std(axis=0).mean()) < 16


def draw_sheets(folder: str, name: str, items: list[tuple[str, list[str]]], at_the_end=last_on_sheet, foot: list[str] = []) -> int:
    """`items`: the file of each picture, and the lines under it. `foot`: names that are written under the last sheet."""
    from PIL import Image, ImageDraw, ImageFont
    folder = Path(folder)
    first, end = [], []
    for file, lines in items:
        with Image.open(file) as img:
            img.load()
            late = at_the_end(img)
            img.thumbnail((CELL - 12, CELL - 12))
            (end if late else first).append((img, lines))
    cells = first + end
    font, head = ImageFont.load_default(13), ImageFont.load_default(20)
    high = CELL + 72
    sheets = [cells[i:i + PER_SHEET] for i in range(0, len(cells), PER_SHEET)] or [[]] * bool(foot)
    under = [', '.join(foot[i:i + 20]) for i in range(0, len(foot), 20)]
    under = ['Scanned pages left out because of their shape:', *under] if foot else []
    for k, some in enumerate(sheets, 1):
        low = 40 + -(-len(some) // ACROSS) * high
        below = under if k == len(sheets) else []
        sheet = Image.new('RGB', (ACROSS * CELL, low + 18 * len(below)), (128, 128, 128))
        d = ImageDraw.Draw(sheet)
        d.text((8, 8), f'{name}, sheet {k} of {len(sheets)}', font=head, fill=(0, 0, 0))
        for i, (img, lines) in enumerate(some):
            x, y = i % ACROSS * CELL, 40 + i // ACROSS * high
            sheet.paste(img, (x + (CELL - img.width) // 2, y + (CELL - img.height) // 2), img if img.mode == 'RGBA' else None)
            for j, line in enumerate(lines):
                d.text((x + 4, y + CELL + j * 16), line, font=font, fill=(0, 0, 0))
        for j, line in enumerate(below):
            d.text((8, low + j * 18), line, font=font, fill=(0, 0, 0))
        part = folder / f'sheet-{k}.part'
        sheet.save(part, 'JPEG', quality=85)
        os.replace(part, folder / f'sheet-{k}.jpg')
    for old in folder.glob('sheet-*.jpg'):
        if int(old.stem[6:]) > len(sheets):
            old.unlink()
    return len(sheets)


# ---------------------------------------------------------------- in the main process

def only_one() -> None:
    import psutil
    if LOCK.exists():
        old = int(LOCK.read_text() or 0)
        if old != os.getpid() and psutil.pid_exists(old) and 'python' in psutil.Process(old).name().lower():
            raise SystemExit(f'pictures.py or magazines.py is running already, process {old}')
    LOCK.write_text(str(os.getpid()))


def unlock() -> None:
    LOCK.unlink(missing_ok=True)


def sha256(path: Path) -> str:
    with open(path, 'rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def find_books(only: str | None) -> list[dict]:
    books = []
    for source, folder in SOURCES.items():
        files = sorted(p for p in folder.iterdir() if p.suffix.lower() == '.pdf') if folder.is_dir() else []
        if not files:
            raise SystemExit(f'{folder}: ' + ('no PDF in it' if folder.is_dir() else 'this folder is missing'))
        books += [{'source': source, 'book': book_name(p), 'path': p, 'scans': False} for p in files]
    if only:
        if not BOOKS.is_dir():
            print(f'not looked at, because it is missing: {BOOKS}', flush=True)
        for folder, source in sorted(EDITIONS.items(), key=lambda x: x[1]):
            books += [{'source': source, 'book': book_name(p), 'path': p, 'scans': True} for p in sorted((BOOKS / folder).rglob('*')) if p.suffix.lower() == '.pdf']
        books = [b for b in books if only.lower() in b['book'].lower()]
        if not books:
            raise SystemExit(f'no book has "{only}" in its name')
    taken: set[tuple] = set()
    for b in books:
        if (b['source'], b['book']) in taken:  # two books of one name: the second says which folder it comes from
            b['book'] = book_name(Path(f'{b["path"].stem} ({b["path"].parent.name})'))
        if (b['source'], b['book']) in taken:
            raise SystemExit(f'two books are called {b["source"]}/{b["book"]}')
        taken.add((b['source'], b['book']))
        b['sha256'] = sha256(b['path'])
    return books


def wanted_file(name: str) -> Path:
    return OUT / 'magazines' / f'wanted-{name}.json'


def all_wanted() -> dict[tuple[str, str], tuple[Path, set[int]]]:
    """The file and the pages of each book in all lists together: so no list takes away what another one pulled."""
    books: dict[tuple[str, str], tuple[Path, set[int]]] = {}
    for file in sorted((OUT / 'magazines').glob('wanted-*.json')):
        for b in json.loads(file.read_text(encoding='utf8')):
            books.setdefault((b['source'], b['book']), (Path(b['path']), set()))[1].update(b['pages'])
    return books


def wanted(name: str) -> list[dict]:
    """The books of one list. `scans` is False, or a photograph that fills a page would only be listed."""
    if not wanted_file(name).exists():
        raise SystemExit(f'{wanted_file(name)}: no such list. Make it with magazines.py --list {name}, or by hand')
    paths = {(b['source'], b['book']): Path(b['path']) for b in json.loads(wanted_file(name).read_text(encoding='utf8'))}
    for (source, book), path in paths.items():
        if source not in MAGAZINES:
            raise SystemExit(f'{source} is not one of {", ".join(sorted(MAGAZINES))}')
        if not path.exists():
            raise SystemExit(f'{path}: this file is missing')
    every = all_wanted()
    return [{'source': at[0], 'book': at[1], 'path': path, 'scans': False, 'pages': every[at][1], 'sha256': sha256(path)} for at, path in paths.items()]


def file_name(r: dict) -> str:
    return f'p{r["page"]:04}-{r["number"]}.png'


def load(folder: Path, name='pictures.jsonl') -> list[dict]:
    records = []
    if (folder / name).exists():
        for line in (folder / name).read_text(encoding='utf8').splitlines():
            try:
                records.append(json.loads(line))
            except ValueError:  # the last line of a run that was cut off
                pass
    return records


def store(folder: Path, records: list[dict], name='pictures.jsonl') -> None:
    folder.mkdir(parents=True, exist_ok=True)
    part = (folder / name).with_suffix('.part')
    part.write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in records), encoding='utf8', newline='\n')
    os.replace(part, folder / name)


def what_stands(source: str, books: list[dict]) -> tuple[dict[str, list[dict]], set[str]]:
    """The records of a source that still count, by book, and the books that lost some. What goes: every record of a PDF
    that changed or of another RULE, every one whose picture is gone, and every copy of a picture that goes."""
    now = {b['book']: b['sha256'] for b in books}
    all_of = {f.parent.name: load(f.parent) for f in sorted((OUT / source).glob('*/pictures.jsonl'))}
    kept, gone = {}, set()
    for book, records in all_of.items():
        kept[book] = []
        for r in records:
            written = 'digest' in r and 'copy_of' not in r
            stands = r['rule'] == RULE and r['sha256'] == now.get(book, r['sha256']) and (not written or (OUT / source / book / file_name(r)).exists())
            if stands:
                kept[book].append(r)
            elif written:
                gone.add(f'{book}/{file_name(r)}')
    lost = set()
    for book in kept:
        kept[book] = [r for r in kept[book] if r.get('copy_of') not in gone]
        if len(kept[book]) != len(all_of[book]):
            lost.add(book)
            kept[book] = [r for r in kept[book] if 'done' not in r]
    # The books with copies first: cut off in between, the next run still sees which pictures go
    for book in sorted(lost, key=lambda b: any(g.startswith(f'{b}/') for g in gone)):
        store(OUT / source / book, kept[book])
    return kept, lost


def pull(book: dict, records: list[dict], known: dict[str, str], pool, said: dict) -> list[dict]:
    """Every page of a book that is not done, then its sheets, then its last line. Of a book with `pages` those, and every
    page looked at before: its last line then says which (`looked`), and the counts are those of these pages."""
    from collections import deque

    import pypdfium2 as pdfium
    folder = OUT / book['source'] / book['book']
    folder.mkdir(parents=True, exist_ok=True)
    stamp = {'pdf': book['path'].as_posix(), 'sha256': book['sha256'], 'rule': RULE}
    before = {n for r in records for n in (r['looked'] if 'looked' in r else [r['page']] if 'page' in r else [])}
    records = [r for r in records if 'done' not in r]  # the old last line: a new one is written when all is pulled
    store(folder, records)
    names = {file_name(r) for r in records if 'digest' in r and 'copy_of' not in r}
    for old in folder.glob('p[0-9]*-*.png'):  # what an earlier PDF of this name left behind
        if old.name not in names:
            old.unlink()
    try:
        pdf = pdfium.PdfDocument(book['path'])
        pages = len(pdf)
        pdf.close()
    except Exception as e:
        print(f'  CANNOT BE OPENED {book["path"].name}: {e}', flush=True)
        said['bad'] += 1
        return records
    look = sorted(book['pages'] | before) if 'pages' in book else range(1, pages + 1)
    have: dict[int, set[int]] = {}
    for r in records:
        have.setdefault(r['page'], set()).add(r['number'])
    found = small = 0
    waiting, rest = deque(), iter(look)

    def more():
        while len(waiting) < 6 and (n := next(rest, None)) is not None:
            waiting.append((n, pool.submit(page_job, str(book['path']), book['source'], n, have.get(n, set()), book['scans'])))
    more()
    bad_pages = []
    with open(folder / 'pictures.jsonl', 'a', encoding='utf8', newline='\n') as out:
        while waiting:
            n, job = waiting.popleft()
            count, few, got, wrong = job.result()
            more()
            found, small = found + count, small + few
            if wrong:
                bad_pages.append(n)
                said['bad'] += 1
                print(f'  PAGE NOT READ {book["path"].name} page {n}: {wrong}', flush=True)
            for r in got:
                spool = r.pop('spool', None)
                if 'digest' in r:
                    if r['digest'] in known:
                        r['copy_of'] = known[r['digest']]
                        if spool:
                            Path(spool).unlink()
                    else:
                        os.replace(spool, folder / file_name(r))
                        known[r['digest']] = f'{book["book"]}/{file_name(r)}'
                        said['pulled'] += 1
                if 'unreadable' in r:
                    print(f'  NOT READABLE {book["path"].name} page {n}, picture {r["number"]}: {r["unreadable"]}', flush=True)
                r = {**stamp, **r}
                out.write(json.dumps(r, ensure_ascii=False) + '\n')
                out.flush()
                records.append(r)
    records.sort(key=lambda r: (r['page'], r['number']))
    items, shown = [], set()
    for r in records:
        if 'digest' in r and r['digest'] not in shown:
            shown.add(r['digest'])
            at = r.get('copy_of', f'{book["book"]}/{file_name(r)}')
            lines = [f'p{r["page"]} no. {r["number"]}', f'{r["width"]}x{r["height"]}']
            if not at.startswith(f'{book["book"]}/'):
                other, _, file = at.rpartition('/')
                lines += [f'= {short(other)}', f'   {file[:-4]}']
            items.append((str(OUT / book['source'] / at), lines))
    pool.submit(draw_sheets, str(folder), book['book'], items).result()
    if not bad_pages:  # a page that could not be read is tried again by the next run
        records.append({**stamp, 'done': True, 'pages': pages, **({'looked': look} if 'pages' in book else {}), 'found': found, 'small': small})
    store(folder, records)
    return records


def short(book: str) -> str:
    """The part of a free PDF's name that says what it is about, short enough for a sheet."""
    name = re.sub(r'(-[a-z0-9]{8,12}){1,2}$', '', book)
    name = re.sub(r'^eng_|\d\d-\d\d_|kill+_?team_|(kt_)?team_?rules_|warhammer_?40,?0?0?0?k?_|faction_pack_|_online_rules', '', name)
    return name[-30:]


def totals(source: str, by_book: list[list[dict]]) -> str:
    records = [r for some in by_book for r in some]
    last = [r for r in records if 'done' in r]
    counts = {
        'written': sum('digest' in r and 'copy_of' not in r for r in records),
        'under 300 pixels': sum(r['small'] for r in last),
        'exact copy': sum('copy_of' in r for r in records),
        'not readable': sum('unreadable' in r for r in records),
        'covers the page': sum('covers_page' in r for r in records),
    }
    if not source.startswith('kt') or source.endswith('-free'):
        del counts['covers the page']
    found = sum(r['found'] for r in last)
    adds = '' if sum(counts.values()) == found and len(last) == len(by_book) else f'  DOES NOT ADD UP: {len(by_book) - len(last)} books not done'
    return f'{source}: {len(by_book)} books, {found} pictures found = ' + ' + '.join(f'{v} {k}' for k, v in counts.items()) + adds


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    which = ap.add_mutually_exclusive_group()
    which.add_argument('--only', help='books with this in their name, those on J: included')
    which.add_argument('--wanted', metavar='LIST', help='only the pages of a list that magazines.py made: wanted-LIST.json')
    a = ap.parse_args()
    be_kind()
    no_network()
    if not Path(PROFILE).exists():
        raise SystemExit(f'the print profile is missing: {PROFILE}')
    books = wanted(a.wanted) if a.wanted else find_books(a.only)
    SPOOL.mkdir(parents=True, exist_ok=True)
    only_one()
    from concurrent.futures import ProcessPoolExecutor
    for old in SPOOL.iterdir():
        try:
            old.unlink()
        except PermissionError:  # a helper of a run that was killed a moment ago still holds it: the next run takes it away
            pass
    start, said = time.time(), {'pulled': 0, 'bad': 0}
    sources = list(dict.fromkeys(b['source'] for b in books))
    stands, todo = {}, []
    known: dict[str, dict[str, str]] = {}
    for source in sources:
        mine = [b for b in books if b['source'] == source]
        stands[source], lost = what_stands(source, mine)
        known[source] = {r['digest']: f'{book}/{file_name(r)}' for book, records in stands[source].items() for r in records if 'digest' in r and 'copy_of' not in r}
        # A book outside --only that held copies of a picture that went is done again as well
        for book in sorted(lost - {b['book'] for b in mine}):
            stand = stands[source][book]
            path, how = next((Path(r['pdf']) for r in stand), None), {'scans': not source.endswith('-free')}
            if source in MAGAZINES:  # its wanted pages, or the whole issue would come; its file from the list, as no record may be left
                path, pages = all_wanted().get((source, book), (path, set()))
                how = {'scans': False, 'pages': pages}
            if path and path.exists() and (sha := sha256(path)) and all(r['sha256'] == sha for r in stand):
                mine.append({'source': source, 'book': book, 'path': path, 'sha256': sha, **how})
        todo += [b for b in sorted(mine, key=lambda b: b['path'].name) if not any('done' in r and b.get('pages', set()) <= set(r.get('looked', [])) for r in stands[source].get(b['book'], []))]
    print(f'{len(books)} books, {len(todo)} to pull, process {os.getpid()}', flush=True)
    if todo:
        with ProcessPoolExecutor(2, initializer=begin, initargs=([(s, d) for s in sources for d in known[s]],)) as pool:
            for i, b in enumerate(todo, 1):
                before, began = said['pulled'], time.time()
                stands[b['source']][b['book']] = pull(b, stands[b['source']].get(b['book'], []), known[b['source']], pool, said)
                print(f'{i}/{len(todo)} {b["source"]} {b["book"]}: {said["pulled"] - before} pictures, {time.time() - began:.0f} s', flush=True)
    for source in sources:
        print(totals(source, [stands[source].get(b['book'], []) for b in books if b['source'] == source]))
    print(f'{said["pulled"]} pictures pulled in this run, {(time.time() - start) / 60:.1f} minutes')
    unlock()
    return 1 if said['bad'] else 0


if __name__ == '__main__':
    raise SystemExit(main())
