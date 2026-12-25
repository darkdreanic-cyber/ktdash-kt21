"""Does pictures.py still do what README.md says? Every picture here is invented; no PDF of Lawrence's is opened.

    selftest_pictures.py        under a minute, no graphics card
"""
import io
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).parent
WORK = Path(tempfile.mkdtemp(prefix='pictures-selftest-', dir=os.environ.get('KTDASH_SELFTEST_DIR', 'G:/Claude Code Environment/books-env/cache/tmp')))
FREE, BOOKS, PULLED = WORK / 'Kill Team 2024', WORK / 'books', WORK / 'pulled'
os.environ.update(KTDASH_PICTURE_SOURCES=str(WORK), KTDASH_BOOKS_PICTURES=str(PULLED), KTDASH_BOOKS=str(BOOKS))

CMYK = (230, 60, 0, 20)  # a strong blue, as ink from 0 to 255
SIZE = (640, 400)


def pattern(seed: int, size=SIZE):
    """A picture that is like no other: coloured blocks."""
    import random

    from PIL import Image
    dice = random.Random(seed)
    img = Image.new('RGB', (16, 10))
    img.putdata([tuple(dice.randrange(256) for _ in range(3)) for _ in range(160)])
    return img.resize(size, Image.NEAREST)


def blue(plain: bool) -> bytes:
    """A PDF with one CMYK JPEG. Pillow stores it inverted and says so in /Decode. The plain one holds the ink as it is
    and no /Decode, as the real PDFs do."""
    from PIL import Image, ImageChops
    img = Image.new('CMYK', (SIZE[0], SIZE[1] + 2 * plain), CMYK)  # not of one size, or the second is a copy of the first
    out = io.BytesIO()
    (ImageChops.invert(img) if plain else img).save(out, 'PDF', resolution=100, quality=95)
    data = out.getvalue()
    found = re.findall(rb'/Decode\s*\[[^\]]*\]', data)
    if len(found) != 1 or b'/DCTDecode' not in data or b'/DeviceCMYK' not in data:
        raise SystemExit(f'Pillow writes CMYK into a PDF otherwise than this test expects: {found}')
    return data.replace(found[0], b' ' * len(found[0])) if plain else data


def pdf(placed: list[tuple], forms: int = 0, form_at: tuple = (1, 0, 0, 1, 0, 0)) -> bytes:
    """One page of 600 x 800 with raw pictures, each (picture, matrix); RGBA gets its mask. With `forms`, they lie that many
    forms deep, each placed by `form_at` where it is drawn: as a /Matrix in the form, pdfium would put it into the pictures' own."""
    import zlib
    objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '']
    names, body = [], ''
    for img, m in placed:
        mask = b''
        for part, space in ([(img.getchannel('A'), b'Gray')] if img.mode == 'RGBA' else []) + [(img.convert('RGB'), b'RGB')]:
            data = zlib.compress(part.tobytes())
            objects.append(b'<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /Device%s /BitsPerComponent 8 %s /Filter /FlateDecode /Length %d >>\nstream\n' % (*img.size, space, mask, len(data)) + data + b'\nendstream')
            mask = b'/SMask %d 0 R' % len(objects)
        names.append(f'/P{len(objects)} {len(objects)} 0 R')
        body += f'q {" ".join(map(str, m))} cm /P{len(objects)} Do Q\n'
    for _ in range(forms):
        objects.append(f'<< /Type /XObject /Subtype /Form /BBox [0 0 600 800] /Resources << /XObject << {" ".join(names)} >> >> /Length {len(body)} >>\nstream\n{body}\nendstream')
        names, body = [f'/F{len(objects)} {len(objects)} 0 R'], f'q {" ".join(map(str, form_at))} cm /F{len(objects)} Do Q\n'
    objects.append(f'<< /Length {len(body)} >>\nstream\n{body}\nendstream')
    objects[2] = f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents {len(objects)} 0 R /Resources << /XObject << {" ".join(names)} >> >> >>'
    out, places = b'%PDF-1.4\n', []
    for i, o in enumerate(objects, 1):
        places.append(len(out))
        out += b'%d 0 obj\n' % i + (o if isinstance(o, bytes) else o.encode()) + b'\nendobj\n'
    start = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objects) + 1) + b''.join(b'%010d 00000 n \n' % p for p in places)
    return out + b'trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objects) + 1, start)


def run(*args: str, **env: str) -> tuple[int, str]:
    p = subprocess.run([sys.executable, str(HERE / 'pictures.py'), *args], capture_output=True, text=True, encoding='utf8', stdin=subprocess.DEVNULL, env=os.environ | env)
    return p.returncode, p.stdout + p.stderr


def lines(book: str, source='kt24-free') -> list[dict]:
    file = PULLED / source / book / 'pictures.jsonl'
    return [json.loads(x) for x in file.read_text(encoding='utf8').splitlines()] if file.exists() else []


def many_pages(file: Path, pages: int, size=(1600, 1000), first=100) -> None:
    """A PDF with one large picture on each page, so that a run over it takes some seconds."""
    import pypdfium2 as pdfium
    whole = pdfium.PdfDocument.new()
    for i in range(pages):
        one = pdfium.PdfDocument(pdf([(pattern(first + i, size), (300, 0, 0, 200, 50, 50))]))
        whole.import_pages(one)
        one.close()
    whole.save(str(file))
    whole.close()


def killed(script: str, args: list[str], env: dict, ready) -> tuple[int, int]:
    """Starts a script, kills only its main process as soon as `ready()`, and gives how many helpers it had and how many
    of them are alive ten seconds later. Those are ended here."""
    import time

    import psutil
    p = subprocess.Popen([sys.executable, str(HERE / script), *args], stdout=subprocess.PIPE, stdin=subprocess.DEVNULL, text=True, encoding='utf8', env=os.environ | env)
    # Its own word for its number: Popen knows only the starter of the venv
    main_process = psutil.Process(int(re.search(r'process (\d+)', p.stdout.readline())[1]))
    until = time.time() + 60
    while not ready() and main_process.is_running() and time.time() < until:
        time.sleep(0.02)
    helpers = main_process.children()
    main_process.kill()
    until = time.time() + 10
    while any(h.is_running() for h in helpers) and time.time() < until:
        time.sleep(0.1)
    alive = [h for h in helpers if h.is_running()]
    for h in alive:
        h.kill()
    p.stdout.close()
    p.wait()
    return len(helpers), len(alive)


def main() -> None:
    from PIL import Image, ImageChops, ImageCms
    said = []

    def check(what: str, ok: bool, detail='') -> None:
        said.append(ok)
        print(('ok    ' if ok else 'WRONG ') + what + (f': {detail}' if detail and not ok else ''), flush=True)

    def picture(book: str, name='p0001-1.png'):
        file = PULLED / 'kt24-free' / book / name
        return Image.open(file) if file.exists() else Image.new('RGB', (1, 1))

    def off(a, b) -> int:
        return max(abs(x - y) for x, y in zip(a, b))

    other = WORK / 'Warhammer 40,000'
    FREE.mkdir()
    (FREE / 'Early.pdf').write_bytes(pdf([(pattern(10), (300, 0, 0, 200, 50, 50))]))
    code, text = run()
    check('a missing source folder: exit code 1, and the folder is named as missing', code == 1 and 'this folder is missing' in text and 'Warhammer 40,000' in text, text)
    (FREE / 'Early.pdf').unlink()
    other.mkdir()
    (other / 'Snails.pdf').write_bytes(pdf([(pattern(9), (300, 0, 0, 200, 50, 50))]))
    code, text = run()
    check('an empty source folder: exit code 1, and the folder is named', code == 1 and 'no PDF' in text and 'Kill Team 2024' in text, text)

    # Red on a clear ground as Pillow writes it, and red that is half clear on the left, with a mask of its own as in the real PDFs
    ring = Image.new('RGBA', SIZE, (0, 200, 0, 0))
    ring.paste((210, 40, 30, 255), (200, 100, 440, 300))
    ring.save(FREE / 'Ring.pdf', resolution=100)
    veil = Image.new('RGBA', SIZE, (210, 40, 30, 255))
    veil.paste((210, 40, 30, 128), (0, 0, 320, 400))
    (FREE / 'Blue inverted.pdf').write_bytes(blue(False))
    (FREE / 'Blue plain.pdf').write_bytes(blue(True))
    twin, upright = pattern(1), (300, 0, 0, 200, 50, 50)
    (FREE / 'A first.pdf').write_bytes(pdf([(pattern(2, (299, 299)), upright), (twin, upright), (pattern(3, (300, 20)), upright)]))
    (FREE / 'B second.pdf').write_bytes(pdf([(pattern(4), (-300, 0, 0, 200, 350, 50)), (twin, upright), (twin, (0, 300, -200, 0, 300, 50))]))
    (FREE / 'Veil.pdf').write_bytes(pdf([(veil, upright)]))
    (FREE / 'Deep.pdf').write_bytes(pdf([(pattern(5), upright)], forms=3))
    (FREE / 'Turned form.pdf').write_bytes(pdf([(pattern(11), upright)], forms=1, form_at=(-1, 0, 0, 1, 600, 0)))
    (FREE / 'Broken.pdf').write_bytes(b'%PDF-1.4\nthis is no PDF')
    code, text = run()
    check('a PDF that cannot be opened is named, the others are pulled all the same, and the exit code says so', code == 1 and 'CANNOT BE OPENED Broken.pdf' in text and len(lines('Ring')) == 2, text)
    (FREE / 'Broken.pdf').unlink()
    code, text = run()
    check('without it the run ends well, and pulls nothing twice', code == 0 and '\n0 pictures pulled' in text, text)

    # What the profile gives for the ink, worked out here and not by pictures.py
    turn = ImageCms.buildTransform('C:/Windows/System32/spool/drivers/color/CoatedFOGRA39.icc', ImageCms.createProfile('sRGB'), 'CMYK', 'RGB', ImageCms.Intent.RELATIVE_COLORIMETRIC, ImageCms.Flags.BLACKPOINTCOMPENSATION)
    ink = Image.new('CMYK', (1, 1), CMYK)
    want, negative = (ImageCms.applyTransform(x, turn).getpixel((0, 0)) for x in (ink, ImageChops.invert(ink)))
    for book, how, way in (('Blue inverted', 'as Pillow stores it', 'profile, stored inverted'), ('Blue plain', 'stored plainly, as in the real PDFs', 'profile, stored plainly')):
        img = picture(book)
        got = img.convert('RGB').getpixel((img.width // 2, img.height // 2))
        check(f'a CMYK picture {how}: {want} within 5, at its own size, by the print profile', off(got, want) <= 5 and img.size == (SIZE[0], SIZE[1] + 2 * (book == 'Blue plain')) and off(want, negative) > 60 and lines(book)[0]['colour'].startswith(way), (got, img.size, lines(book)[:1]))

    img = picture('Ring')
    got = [img.convert('RGBA').getpixel(at) for at in ((320, 200), (600, 390))]
    check('a picture with transparency: its size, its colour, and clear where it was', img.size == SIZE and img.mode == 'RGBA' and off(got[0], (210, 40, 30, 255)) <= 6 and got[1][3] == 0 and lines('Ring')[0]['transparent'], (img, got))
    check('half clear stays half clear, and the colour under it is not mixed with white or black', picture('Veil').mode == 'RGBA' and picture('Veil').tobytes() == veil.tobytes(), picture('Veil').getpixel((10, 10)))
    same = picture('Deep').convert('RGB')
    check('a picture three form objects deep is found, dot for dot', same.size == SIZE and same.tobytes() == pattern(5).tobytes(), same)
    form, deep = lines('Turned form'), lines('Deep')
    check('a picture in a form that is placed mirrored is recorded as mirrored', form[0]['mirrored'] and not deep[0]['mirrored'], (form, deep))

    a, b = lines('A first'), lines('B second')
    check('299 pixels on the longer side is left out and counted, 300 is pulled, and numbers do not move', [r.get('number') for r in a] == [2, 3, None] and a[-1]['small'] == 1 and a[-1]['found'] == 3 and a[-1]['done'] and picture('A first', 'p0001-3.png').size == (300, 20), a)
    files = sorted(f.name for f in (PULLED / 'kt24-free').glob('[AB] */*.png'))
    check('a copy in a second book is written once, with a line for each place it stands', files == ['p0001-1.png', 'p0001-2.png', 'p0001-3.png'] and [r.get('copy_of') for r in b] == [None, 'A first/p0001-2.png', 'A first/p0001-2.png', None], (files, b))
    check('the page shows it mirrored, upright, turned: each said in its line', [(r['mirrored'], r['turned']) for r in b[:3]] == [(True, False), (False, False), (False, True)], b)
    about = a[0]
    check('a line names the PDF, its sha256, the rule, the size and the way of the colour', all(about.get(k) for k in ('pdf', 'sha256', 'rule', 'page', 'number', 'width', 'height', 'colour')), about)
    check('every book has a contact sheet', len(list(PULLED.glob('*/*/sheet-1.jpg'))) == 9, list(PULLED.glob('*/*/sheet-1.jpg')))
    total = re.search(r'kt24-free: 8 books, (\d+) pictures found = (\d+) written \+ (\d+) under 300 pixels \+ (\d+) exact copy \+ (\d+) not readable', text)
    check('the counts at the end are right, and add up', bool(total) and [int(x) for x in total.groups()] == [12, 9, 1, 2, 0] and 'DOES NOT ADD UP' not in text, text)

    # Cut off in the middle: half a last line, no end line, a picture whose line was never written
    file = PULLED / 'kt24-free' / 'B second' / 'pictures.jsonl'
    whole, sheet = file.read_text(encoding='utf8'), PULLED / 'kt24-free' / 'B second' / 'sheet-1.jpg'
    sheet.unlink()
    file.write_text(whole.splitlines()[0] + '\n' + whole.splitlines()[1][:40], encoding='utf8')
    code, text = run()
    check('a book that was cut off is finished, to the same lines and sheet', code == 0 and file.read_text(encoding='utf8') == whole and sheet.exists() and '\n0 pictures pulled' in text, text)

    # The first book is replaced: its old picture goes, and the second book, which held copies of it, gets its own
    (FREE / 'A first.pdf').write_bytes(pdf([(pattern(6), upright)]))
    code, text = run()
    a, b = lines('A first'), lines('B second')
    check('a PDF replaced under the same name is pulled again, and nothing of the old one stays', picture('A first').tobytes() == pattern(6).tobytes() and [f.name for f in (PULLED / 'kt24-free' / 'A first').glob('*.png')] == ['p0001-1.png'] and len(a) == 2, a)
    check('the book that held copies of its pictures is done again', picture('B second', 'p0001-2.png').tobytes() == twin.tobytes() and [r.get('copy_of') for r in b] == [None, None, 'B second/p0001-2.png', None] and '\n2 pictures pulled' in text, (b, text))

    # A book of the big collection: only with --only, and a scan of the page is listed, not written
    (BOOKS / 'Kill Team 2021').mkdir(parents=True)
    (BOOKS / 'Kill Team 2021' / 'Scan of snails.pdf').write_bytes(pdf([(pattern(7, (600, 800)), (600, 0, 0, 800, 0, 0)), (pattern(8), upright)]))
    code, text = run()
    before = (PULLED / 'kt21').exists()
    code, text = run('--only', 'snails')
    scan = lines('Scan of snails', 'kt21')
    check('a book on J: is pulled only with --only, and its page-sized picture only listed', not before and code == 0 and [bool(r.get('covers_page')) for r in scan] == [True, False, False] and [f.name for f in (PULLED / 'kt21' / 'Scan of snails').glob('*.png')] == ['p0001-2.png'] and '2 pictures found = 1 written' in text and '1 covers the page' in text, (scan, text))

    (PULLED / 'pictures.pid').write_text(str(os.getpid()))
    code, text = run()
    check('a second run beside a running one is refused', code == 1 and 'running already' in text, text)

    # Only the main process killed, as the task manager does it. Folders of its own, or the counts above would move
    long, books = WORK / 'long', {}
    (long / 'Kill Team 2024').mkdir(parents=True)
    (long / 'Warhammer 40,000').mkdir()
    many_pages(long / 'Kill Team 2024' / 'Long.pdf', 60)
    (long / 'Warhammer 40,000' / 'Snails.pdf').write_bytes(pdf([(pattern(9), upright)]))
    for name in ('undisturbed', 'killed'):
        env = {'KTDASH_PICTURE_SOURCES': str(long), 'KTDASH_BOOKS_PICTURES': str(long / name)}
        file = long / name / 'kt24-free' / 'Long' / 'pictures.jsonl'
        if name == 'killed':
            helpers, alive = killed('pictures.py', [], env, lambda: file.exists() and file.read_bytes().count(b'\n') >= 5)
            then = file.read_bytes().count(b'\n')
        code, text = run(**env)
        books[name] = file.read_bytes()
    check('only the main process killed in the middle: its helpers end by themselves, and the next run ends with the same lines', helpers == 2 and alive == 0 and 5 <= then < 60 and code == 0 and books['killed'] == books['undisturbed'] and books['killed'].count(b'\n') == 61, (helpers, alive, then, text))

    print(f'{sum(said)} of {len(said)} checks passed')
    if all(said):
        import shutil
        shutil.rmtree(WORK)  # made by this run, a few lines up
    else:
        raise SystemExit(f'left for a look: {WORK}')


if __name__ == '__main__':
    main()
