"""Do the book scripts still do what README.md says? All text here is invented; nothing is read from a book.

    selftest.py        about a minute, on the graphics card
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).parent
WORK = Path(tempfile.mkdtemp(prefix='books-selftest-', dir=os.environ.get('KTDASH_SELFTEST_DIR', 'G:/Claude Code Environment/books-env/cache/tmp')))
os.environ.update(KTDASH_BOOKS=str(WORK / 'books'), KTDASH_BOOKS_TEXT=str(WORK / 'text'))

HEAD = ['Name', 'A', 'BS', 'D', 'SR']
TABLE = [
    ['Teapot launcher', '5', '3+', '4/6', 'Range 8", Piercing 1'],
    ['Rusty ladle', '4', '2+', '3/5', 'Lethal 5+'],
    ['Angry goose', '6', '4+', '1/7', 'Balanced, D3+2'],
    ['Wet sponge', '3', '5+', '2/2', '-'],
    ['Garden gnome', '4', '3+', '0/9', 'Blast 2", 10 uses'],
]
STATS = [('APL', '2'), ('MOVE', '6"'), ('SAVE', '4+'), ('WOUNDS', '18')]
WRAPPED = ['Whenever the head gardener is ready to water', 'the invisible tulips, add 1" to its patience.']


def scan() -> Path:
    """One page that is a picture only: a statline white on black, a table, a sentence that wraps."""
    from PIL import Image, ImageDraw, ImageFont
    def font(size):
        return ImageFont.load_default(size)
    img = Image.new('RGB', (2480, 3508), (236, 234, 230))
    d = ImageDraw.Draw(img)
    d.text((180, 220), 'HEAD GARDENER', font=font(90), fill=(20, 20, 20))
    for i, (name, value) in enumerate(STATS):
        x = 1300 + i * 260
        d.rectangle((x, 180, x + 230, 480), fill=(15, 15, 18))
        d.text((x + 115, 230), name, font=font(34), fill=(240, 240, 240), anchor='mm')
        d.text((x + 115, 390), value, font=font(80), fill=(255, 255, 255), anchor='mm')
    for r, row in enumerate([HEAD, *TABLE]):
        y = 640 + r * 74
        if r % 2:
            d.rectangle((170, y - 12, 2300, y + 58), fill=(205, 205, 205))
        for x, cell in zip((190, 1000, 1200, 1400, 1640), row):
            d.text((x, y), cell, font=font(42), fill=(25, 25, 25))
    for i, text in enumerate(WRAPPED):
        d.text((190, 1300 + i * 58), text, font=font(42), fill=(25, 25, 25))
    file = WORK / 'books' / 'Kill Team 2021' / 'Gardeners (scan).pdf'
    file.parent.mkdir(parents=True)
    img.save(file, resolution=300)
    return file


def printed(name: str, mode: int) -> Path:
    """One page with a text layer: mode 0 is printed text, mode 3 the hidden text of an old OCR pass."""
    lines = ['The printed page says that a teapot is of use to the team on each turn.', 'It has 7 cups and a save of 3+ within 4" of the table.', 'If it is not in the kitchen then it can be in the garden, and that is that.']
    body = f'BT /F1 14 Tf {mode} Tr 60 700 Td ' + ' '.join(f"({x}) Tj 0 -24 Td" for x in lines) + ' ET'
    objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
               f'<< /Length {len(body)} >>\nstream\n{body}\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    out, places = b'%PDF-1.4\n', []
    for i, o in enumerate(objects, 1):
        places.append(len(out))
        out += f'{i} 0 obj\n{o}\nendobj\n'.encode()
    start = len(out)
    out += f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n'.encode() + b''.join(f'{p:010} 00000 n \n'.encode() for p in places)
    out += f'trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n'.encode()
    file = WORK / 'books' / 'Kill Team 2024' / f'{name}.pdf'
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(out)
    return file


def script(name: str, *args: str) -> str:
    p = subprocess.run([sys.executable, str(HERE / name), *args], capture_output=True, text=True, encoding='utf8')
    if p.returncode:
        raise SystemExit(f'{name} failed:\n{p.stdout}{p.stderr}')
    return p.stdout


def main() -> None:
    sys.path.insert(0, str(HERE))
    from common import OUT, numbers
    from measure import compare
    said = []

    def check(what: str, ok: bool, detail='') -> None:
        said.append(ok)
        print(('ok    ' if ok else 'WRONG ') + what + (f': {detail}' if detail and not ok else ''))

    # measure.py names a changed digit, and nothing else
    page = '\n'.join(' '.join(r) for r in [HEAD, *TABLE])
    same, other = compare(page, page), compare(page, page.replace('4/6', '4/5'))
    check(f"two identical copies: no difference in {same['numbers']['key']} numbers and {same['words']['key']} words", not any(same[k][m] for k in same for m in ('missing', 'made_up')))
    check('one digit changed: named as 4/6 missing and 4/5 made up, and nothing else', other['numbers']['missing'] == ['4/6'] and other['numbers']['made_up'] == ['4/5'] and not other['words']['missing'], other)

    scan(), printed('Teapots', 0), printed('Old scan', 3)
    script('survey.py')
    books = {b['book']: b for b in json.loads((OUT / 'books.json').read_text(encoding='utf8'))['books']}
    kinds = {k: b['kinds'] for k, b in books.items()}
    check('the survey tells a picture, a printed layer and an old hidden OCR layer apart', kinds == {'Gardeners (scan)': ['none'], 'Teapots': ['text'], 'Old scan': ['hidden']}, kinds)

    first = script('read.py')
    check('the first run reads the 3 pages', '3 pages read' in first, first)
    lines = (OUT / 'kt21' / 'Gardeners (scan)' / 'p0001.txt').read_text(encoding='utf8').splitlines()
    want = 0
    for row in TABLE:
        got = next((x for x in lines if row[0].lower() in x.lower()), '')
        want += len(numbers(' '.join(row)))
        check(f'the row of the {row[0]}, digit for digit ({len(numbers(" ".join(row)))} numbers)', numbers(got) == numbers(' | '.join(row)), got)
    stats = next((x for x in lines if '18' in numbers(x)), '')
    check('the statline, white on black: 2, 6", 4+, 18', numbers(stats) == ['2', '6"', '4+', '18'], stats)
    whole = compare(' '.join([*(c for r in [HEAD, *TABLE] for c in r), *(c for s in STATS for c in s), 'HEAD GARDENER', *WRAPPED]), '\n'.join(lines[1:]))
    check(f"the whole page against what was drawn: {whole['numbers']['found']} of {whole['numbers']['key']} numbers, {whole['words']['found']} of {whole['words']['key']} words, {len(whole['numbers']['made_up'])} numbers made up", not whole['numbers']['missing'] and not whole['numbers']['made_up'] and not whole['words']['missing'], whole)
    methods = {b: json.loads((OUT / e / b / 'pages.jsonl').read_text(encoding='utf8'))['method'] for e, b in (('kt21', 'Gardeners (scan)'), ('kt24', 'Teapots'), ('kt24', 'Old scan'))}
    check('every page says how it was read; a printed layer is kept, an old OCR layer is not', methods == {'Gardeners (scan)': 'reader', 'Teapots': 'text layer', 'Old scan': 'reader'}, methods)

    second = script('read.py')
    check('a second run reads no page', '0 pages read' in second and ' 0 pages to read' in second, second)
    found = script('find.py', 'water the invisible tulips', '--edition', 'kt21')
    check('find.py follows a sentence over the end of a line, and gives book and page', 'Gardeners (scan)' in found and 'PDF page 1' in found, found)
    print(f'{sum(said)} of {len(said)} checks passed')
    if all(said):
        import shutil
        shutil.rmtree(WORK)  # made by this run, a few lines up
    else:
        raise SystemExit(f'left for a look: {WORK}')


if __name__ == '__main__':
    main()
