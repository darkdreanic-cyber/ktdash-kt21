"""Do the book scripts still do what README.md says? All text here is invented; nothing is read from a book.

    selftest.py        about half a minute, on the graphics card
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
    from PIL import Image, ImageDraw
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


def font(size: int):
    from PIL import ImageFont
    return ImageFont.load_default(size)


SLANTED = [f'{a} {b} moves {n}" and rolls {n + 2} dice near the old pond.' for n, (a, b) in enumerate([('A gentle', 'heron'), ('The quiet', 'otter'), ('One brave', 'snail'), ('A sleepy', 'badger'), ('The other', 'magpie'), ('Some tired', 'beetle'), ('A clever', 'spider'), ('The oldest', 'turtle')], 2)]
LARGE = 'The great pumpkin weighs 47 stones and wins 3 medals.'
WHERE = (3000, 4000)  # of that line on its page, at 300 dpi


def slanted() -> Path:
    """Two pages: lines that climb by four degrees, as in a photograph of a book; and lines printed upside down and mirrored, which nobody can read."""
    from PIL import Image, ImageDraw, ImageOps
    first = Image.new('RGB', (2480, 3508), (236, 234, 230))
    d = ImageDraw.Draw(first)
    for i, text in enumerate(SLANTED):
        d.text((500, 900 + i * 58), text, font=font(42), fill=(25, 25, 25))
    first = first.rotate(4, resample=Image.BICUBIC, fillcolor=(236, 234, 230))
    second = Image.new('RGB', (2480, 3508), (236, 234, 230))
    d = ImageDraw.Draw(second)
    for i, text in enumerate(SLANTED):
        d.text((300, 900 + i * 150), text, font=font(42), fill=(25, 25, 25))
    second = ImageOps.flip(second)
    ImageDraw.Draw(second).text((300, 300), 'This line of the page is clear.', font=font(60), fill=(25, 25, 25))
    file = WORK / 'books' / 'Kill Team 2018' / 'Pond (photographed).pdf'
    file.parent.mkdir(parents=True)
    first.save(file, resolution=300, save_all=True, append_images=[second])
    return file


def squeezed() -> Path:
    """Three lines too narrow to read, which come back as a letter or so each; then twice two sentences printed over each other, which come back as nonsense."""
    from PIL import Image, ImageDraw, ImageFilter
    ink, paper = (25, 25, 25), (236, 234, 230)
    top, under = 'The invisible gardener waters every tulip twice before the kettle boils.', 'Seven sleepy badgers carry a purple piano up the hill on every Monday.'
    img = Image.new('RGB', (2480, 3508), paper)
    d = ImageDraw.Draw(img)
    d.text((300, 300), 'The kettle page has one clear line.', font=font(60), fill=ink)
    for i, (width, blur) in enumerate([(425, 0), (425, 1.5), (595, 0)]):
        line = Image.new('RGB', (1700, 60), paper)
        ImageDraw.Draw(line).text((5, 3), top, font=font(42), fill=ink)
        img.paste(line.resize((width, 60), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur)), (300, 900 + i * 400))
    for y in (2200, 2600):
        d.text((300, y), top, font=font(42), fill=ink)
        d.text((300, y + 16), under, font=font(42), fill=ink)
    file = WORK / 'books' / 'Kill Team 2018' / 'Kettles (squeezed).pdf'
    img.save(file, resolution=300, quality=95)
    return file


def large() -> Path:
    """A page of 7,000 dots at 300 dpi: too large for the card, so it is drawn smaller."""
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (5000, 7000), (236, 234, 230))
    ImageDraw.Draw(img).text(WHERE, LARGE, font=font(60), fill=(25, 25, 25))
    file = WORK / 'books' / 'Kill Team 2018' / 'Pumpkins.pdf'
    img.save(file, resolution=300)
    return file


def printed(name: str, mode: int, body: str = '') -> Path:
    """One page with a text layer: mode 0 is printed text, mode 3 the hidden text of an old OCR pass."""
    lines = ['The printed page says that a teapot is of use to the team on each turn.', 'It has 7 cups and a save of 3+ within 4" of the table.', 'If it is not in the kitchen then it can be in the garden, and that is that.']
    body = body or f'BT /F1 14 Tf {mode} Tr 60 700 Td ' + ' '.join(f"({x}) Tj 0 -24 Td" for x in lines) + ' ET'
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


def card(name: str, *more: str) -> Path:
    """One printed page with words at given places (points from the left and the foot), as on a datacard."""
    parts = [(60, 700, 12, 'Teapot launcher'), (200, 700, 12, '4'), (214, 700, 12, '3+'), (240, 700, 12, '4/6'), (60, 680, 12, 'Ladle'), (94, 686, 5, '2'), (60, 660, 12, 'Twice'), (60, 660, 12, 'Twice'), (700, 640, 12, 'Outside')]
    parts += [(60, 620 - 20 * i, 12, x) for i, x in enumerate(more)]
    body = 'BT ' + ' '.join(f'/F1 {size} Tf 1 0 0 1 {x} {y} Tm ({text}) Tj' for x, y, size, text in parts) + ' ET'
    file = WORK / 'cards' / f'{name}.pdf'
    file.parent.mkdir(parents=True, exist_ok=True)
    made = printed(name, 0, body)
    made.replace(file)
    return file


def script(name: str, *args: str) -> str:
    p = subprocess.run([sys.executable, str(HERE / name), *args], capture_output=True, text=True, encoding='utf8')
    if p.returncode:
        raise SystemExit(f'{name} failed:\n{p.stdout}{p.stderr}')
    return p.stdout


def main() -> None:
    sys.path.insert(0, str(HERE))
    from common import OUT, numbers, printed_pages
    from find import pattern
    from measure import compare
    from read import bad_lines
    said = []

    def check(what: str, ok: bool, detail='') -> None:
        said.append(ok)
        print(('ok    ' if ok else 'WRONG ') + what + (f': {detail}' if detail and not ok else ''))

    # measure.py names a changed digit, and nothing else
    page = '\n'.join(' '.join(r) for r in [HEAD, *TABLE])
    same, other = compare(page, page), compare(page, page.replace('4/6', '4/5'))
    check(f"two identical copies: no difference in {same['numbers']['key']} numbers and {same['words']['key']} words", not any(same[k][m] for k in same for m in ('missing', 'made_up')))
    check('one digit changed: named as 4/6 missing and 4/5 made up, and nothing else', other['numbers']['missing'] == ['4/6'] and other['numbers']['made_up'] == ['4/5'] and not other['words']['missing'], other)

    # find.py takes the three ways to write a cost as one, in both directions, and nothing else with them
    ways = ['0AP', 'OAP', '0 AP']
    miss = [(a, b) for a in ways for b in ways if not pattern(a).search(f'costs {b.lower()} each')]
    wrong = [a for a in ways if pattern(a).search('10ap') or pattern(a).search('soap') or pattern(a).search('0 apples') or pattern(a).search('1ap')]
    check('find.py: 0AP, OAP and 0 AP find each other, and not 10AP, 1AP, soap or 0 apples', not miss and not wrong, (miss, wrong))

    # Which wide lines count as not read, and which as badly read: a line 1,000 wide and 50 high has room for 20 signs and more
    def kind(text: str, score: float, width=1000) -> tuple:
        return bad_lines([[0, 0, width, 50, text, score]])
    got = [kind('gde', 0.6), kind('a      gd      e', 0.6), kind('Thc kettlc bqils agoin and agoin', 0.6), kind('The kettle boils again and again', 0.95), kind('+++++++', 0.6), kind('++4+++', 0.6), kind('S AP D', 0.95), kind('gde', 0.6, 200)]
    check('a scrap of a wide line is a line not read, nonsense of full length a badly read one; a row of plus signs, a sure line and a short one are neither', got == [(1, 0), (1, 0), (0, 1), *[(0, 0)] * 5], got)

    # Printed page numbers of a scan that lacks two pages: right on both sides of the gap, none for a cover, none where in doubt
    pages = {1: set(), 2: set(), **{n: {n - 2} for n in range(3, 14)}, **{n: {n} for n in range(14, 26)}, 26: {3}}
    pages[6], pages[13] = set(), set()
    said_pages = printed_pages(pages)
    check('printed page numbers: right on both sides of missing pages, none for a cover or in doubt', said_pages == {**{n: n - 2 for n in range(3, 13)}, **{n: n for n in range(14, 26)}}, said_pages)

    # words.py and cuts.py, the Python parts of the whole-book check
    store, cards = WORK / 'words', WORK / 'cards'
    file = card('Kitchen')
    done = json.loads(script('words.py', str(store), str(cards)).splitlines()[-1])
    page = json.loads((store / 'Kitchen.json').read_text(encoding='utf8'))['pages'][0]
    found = {w[4]: w for w in page['words']}
    check('words.py: every word once with its place at 300 dpi; cells that stand close stay apart; what lies off the page is left out', sorted(w[4] for w in page['words']) == sorted(['Teapot', 'launcher', '4', '3+', '4/6', 'Ladle', '2', 'Twice']) and abs(found['Teapot'][0] - 60 * 300 / 72) < 6 and abs(found['Teapot'][3] - (842 - 700) * 300 / 72) < 16, page['words'])
    check('words.py: a small raised figure is a word of its own, lower than a full one', found['2'][3] - found['2'][1] < 0.6 * (found['4'][3] - found['4'][1]) and found['Ladle'][4] == 'Ladle', page['words'])
    check('words.py: the pieces of a line are there too, and say that the page is printed text or has too little of it', any('Teapot launcher' in s[4] for s in page['seg']) and page['kind'] in ('text', 'none'), page['seg'])
    again = json.loads(script('words.py', str(store), str(cards)).splitlines()[-1])
    card('Kitchen', 'Another line')
    third = json.loads(script('words.py', str(store), str(cards), ).splitlines()[-1])
    check('words.py: a second run reads nothing, and a changed PDF is read again', (done['read'], again['read'], again['kept'], third['read']) == (1, 0, 1, 1) and 'Another' in (store / 'Kitchen.json').read_text(encoding='utf8'), (done, again, third))
    (cards / 'Broken.pdf').write_bytes(b'no PDF at all')
    bad = [subprocess.run([sys.executable, str(HERE / 'words.py'), str(store), *a], capture_output=True, text=True, encoding='utf8') for a in ([str(cards)], [str(WORK / 'nowhere')])]
    check('words.py: a PDF it cannot read, and a folder without one, are named and end with 2', all(p.returncode == 2 for p in bad) and 'Broken.pdf' in bad[0].stderr and 'nowhere' in bad[1].stderr, [p.stderr for p in bad])
    (cards / 'Broken.pdf').unlink()
    def part(box: list) -> dict:
        return {'pdf': str(file), 'page': 1, 'box': box}
    job = {'edition': 'kt24', 'counts': {'values': 3, 'agreed': 1, 'differs': 2, 'settled': 0, 'not compared': 0}, 'sections': [['Numbers', 'Printed otherwise.']], 'groups': [{'section': 0, 'members': [
        {'number': n, 'cut': f'{n:04}.png', 'team': 'T', 'operative': who, 'what': 'Launcher: Atk', 'site': '<5>', 'book': '4', 'marks': [], 'at': f'teams/T/{who}', 'file': file.name, 'page': 1, 'parts': parts}
        for n, who, parts in ((7, 'Cook', [part([240, 560, 1000, 600]), part([240, 640, 1000, 700])]), (9, 'Maid', [part([240, 560, 1000, 600]), part([240, 560, 1000, 600]), part([240, 620, 1000, 680]), part([300, 630, 900, 670]), part([240, 700, 1000, 760])]))]}]}
    (WORK / 'cuts.json').write_text(json.dumps(job), encoding='utf8')
    script('cuts.py', str(WORK / 'cuts.json'), str(WORK / 'look'))
    from PIL import Image
    size, more = (Image.open(WORK / 'look' / 'cuts' / f'{n}.png').size for n in ('0007', '0009'))
    shown = (WORK / 'look' / 'look.html').read_text(encoding='utf8')
    check('cuts.py: a cut holds the strip with the name and the line, at 150 dpi', 400 <= size[0] <= 410 and 70 <= size[1] <= 90, size)
    check('cuts.py: three parts one under the other, and none twice: not the same one, not one that lies inside another', more[0] == size[0] and 110 <= more[1] <= 140, (size, more))
    check('cuts.py: look.html shows the same difference of two operatives once, each with its number and its own cut, and a value is never read as HTML', shown.count('class="row"') == 1 and all(x in shown for x in ('cuts/0007.png', 'cuts/0009.png', '>7</span>', '>9</span>', 'Cook', 'Maid', '&lt;5&gt;')) and '<5>' not in shown, shown)
    check('cuts.py: look.html says at its top that conditions inside rule texts are not compared', 'Conditions inside rule texts are not compared' in shown.split('<h2>')[0], shown[:900])

    scan(), printed('Teapots', 0), printed('Old scan', 3), slanted(), squeezed(), large()
    script('survey.py')
    books = {b['book']: b for b in json.loads((OUT / 'books.json').read_text(encoding='utf8'))['books']}
    kinds = {k: b['kinds'] for k, b in books.items()}
    check('the survey tells a picture, a printed layer and an old hidden OCR layer apart', kinds == {'Gardeners (scan)': ['none'], 'Teapots': ['text'], 'Old scan': ['hidden'], 'Pond (photographed)': ['none', 'none'], 'Pumpkins': ['none'], 'Kettles (squeezed)': ['none']}, kinds)

    first = script('read.py')
    check('the first run reads the 7 pages', '7 pages read' in first, first)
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

    pond = OUT / 'kt18' / 'Pond (photographed)'
    about = [json.loads(x) for x in (pond / 'pages.jsonl').read_text(encoding='utf8').splitlines()]
    texts = [(pond / f'p000{n}.txt').read_text(encoding='utf8') for n in (1, 2)]
    got = compare('\n'.join(SLANTED), texts[0].split('\n', 1)[1])
    check(f"a page that slants by four degrees: {got['numbers']['found']} of {got['numbers']['key']} numbers, {got['words']['found']} of {got['words']['key']} words, no line lost", not got['numbers']['missing'] and not got['words']['missing'] and about[0]['dropped_lines'] == 0, (got, about[0]))
    check('lines nobody can read are counted, and the page says so in its first line', about[1]['dropped_lines'] > 0 and 'could not be read' in texts[1].splitlines()[0] and 'is clear' in texts[1], (about[1], texts[1]))
    low = [x.split('\t') for x in (OUT / 'low-confidence.tsv').read_text(encoding='utf8').splitlines()]
    check('that page is on low-confidence.tsv, with the lines not read and the lines badly read in columns of their own', any(x[1:3] == ['Pond (photographed)', '2'] and x[5:] == [str(about[1]['weak_lines']), str(about[1]['dropped_lines'])] for x in low[1:]) and low[0][5:] == ['lines read below 0.8', 'lines not read'], low)
    kettles = OUT / 'kt18' / 'Kettles (squeezed)'
    record, text = (kettles / 'pages.jsonl').read_text(encoding='utf8'), (kettles / 'p0001.txt').read_text(encoding='utf8')
    about = json.loads(record)
    row = next((x for x in low if x[1:3] == ['Kettles (squeezed)', '1']), [])
    check('wide lines read as a scrap are counted as not read, in the first line and on low-confidence.tsv', about['scraps'] > 0 and about['dropped_lines'] >= about['scraps'] and f"MISSING: {about['dropped_lines']} line" in text.splitlines()[0] and row[6:] == [str(about['dropped_lines'])], (about, text))
    check('a wide line read as nonsense is counted as badly read, and is on low-confidence.tsv', about['weak_lines'] > 0 and row[5:6] == [str(about['weak_lines'])], (about, text))
    # Records as they were before scraps were counted: a recount puts them right without reading, and a second one changes nothing
    older = {k: v for k, v in about.items() if k != 'scraps'} | {'weak_lines': 0, 'dropped_lines': about['dropped_lines'] - about['scraps']}
    (kettles / 'pages.jsonl').write_text(json.dumps(older) + '\n', encoding='utf8')
    (kettles / 'p0001.txt').write_text(text.split('. MISSING', 1)[0] + '\n' + text.split('\n', 1)[1], encoding='utf8', newline='\n')
    again = []
    for _ in range(2):
        script('read.py', '--recount')
        again.append(json.loads((kettles / 'pages.jsonl').read_text(encoding='utf8')) == about and (kettles / 'p0001.txt').read_text(encoding='utf8') == text)
    check('a recount from the stored page gives the same counts and the same first line, twice', again == [True, True], again)
    big = next((s for s in json.loads((OUT / 'kt18' / 'Pumpkins' / 'p0001.json').read_text(encoding='utf8')) if 'pumpkin' in s[4]), [0, 0, 0, 0, ''])
    check('a page too large for the card: its places are at 300 dpi all the same', abs(big[0] - WHERE[0]) < 30 and abs(big[1] - WHERE[1]) < 40 and numbers(big[4]) == ['47', '3'], big)

    second = script('read.py')
    check('a second run reads no page', '0 pages read' in second and ' 0 pages to read' in second, second)
    found = script('find.py', 'water the invisible tulips', '--edition', 'kt21')
    check('find.py follows a sentence over the end of a line, and gives book and page', 'Gardeners (scan)' in found and 'PDF page 1' in found, found)
    alone = subprocess.run([sys.executable, '-I', '-X', 'utf8', str(HERE / 'find.py'), 'water the invisible tulips', '--edition', 'kt21'], capture_output=True, text=True, encoding='utf8')
    check('find.py finds the same when Python is started with -I', alone.returncode == 0 and alone.stdout == found, alone.stderr)
    # A PDF replaced by a shorter one: nothing of the old one is found any more
    slanted_file = WORK / 'books' / 'Kill Team 2018' / 'Pond (photographed).pdf'
    slanted_file.write_bytes((WORK / 'books' / 'Kill Team 2024' / 'Teapots.pdf').read_bytes() + b'\n% another file\n')
    script('survey.py'), script('read.py')
    left = sorted(f.name for f in pond.glob('p0*'))
    check('a PDF replaced by a shorter one leaves no old page behind', left == ['p0001.json', 'p0001.txt'] and 'teapot' in (pond / 'p0001.txt').read_text(encoding='utf8') and len((pond / 'pages.jsonl').read_text(encoding='utf8').splitlines()) == 1, left)

    # find.py never passes over a book in silence: "not found" must mean that every book chosen was looked at
    def find(*args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(HERE / 'find.py'), 'teapot', *args], capture_output=True, text=True, encoding='utf8')

    def says(p: subprocess.CompletedProcess) -> str:
        return f'exit {p.returncode}: {p.stdout}{p.stderr}'

    teapots = OUT / 'kt24' / 'Teapots'
    # A space inside the name, not at its end: Windows finds "Teapots " all the same
    teapots.rename(teapots.with_name('Tea pots'))
    p = find('--book', 'Teapots')
    check('find.py: a book without its folder is named, and it ends with 2', p.returncode == 2 and 'Teapots' in p.stderr, says(p))
    teapots.with_name('Tea pots').rename(teapots)
    page = OUT / 'kt24' / 'Old scan' / 'p0001.json'
    page.rename(WORK / 'p0001.json.away')
    p = find('--book', 'Old scan')
    check('find.py: a book that lacks a page file is named, and it ends with 2', p.returncode == 2 and 'Old scan' in p.stderr, says(p))
    (WORK / 'p0001.json.away').rename(page)
    # A copy must come later in the alphabet: the first of two equal files is the one that is read
    (WORK / 'books' / 'Kill Team 2024' / 'Urn.pdf').write_bytes((WORK / 'books' / 'Kill Team 2024' / 'Teapots.pdf').read_bytes())
    script('survey.py')
    p = find('--book', 'Urn')
    check('find.py: the name of a copy searches the book it is a copy of', p.returncode == 0 and 'teapot' in p.stdout and 'Teapots' in p.stderr, says(p))
    p = find('--book', 'No such book')
    check('find.py: a --book that matches no book ends with 2', p.returncode == 2 and 'No such book' in p.stderr, says(p))
    without = find('--book', 'Teapots')
    (OUT / 'kt24' / 'Stray').mkdir()
    p = find('--book', 'Teapots')
    check('find.py: a folder that no entry names is named, and the search ends as without it', (p.returncode, p.stdout) == (without.returncode, without.stdout) and 'Stray' in p.stderr, says(p))
    (OUT / 'kt24' / 'Stray').rmdir()
    # words.py keeps the text of the books: never in a repository, but for the folder made for it
    (WORK / 'repo' / '.git').mkdir(parents=True)
    (WORK / 'repo' / 'books-check').mkdir()

    def words(out: Path) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(HERE / 'words.py'), str(out), str(WORK / 'books' / 'Kill Team 2024' / 'Teapots.pdf')], capture_output=True, text=True, encoding='utf8')

    inside, made = WORK / 'repo' / 'tools' / 'store', WORK / 'repo' / 'books-check' / '_words'
    p, q = words(inside), words(made)
    check('words.py: a store inside a repository is refused with 2 and nothing is written; books-check is the place for it', p.returncode == 2 and 'repository' in p.stderr and not inside.exists() and q.returncode == 0 and (made / 'Teapots.json').is_file(), f'{says(p)} / {says(q)}')
    print(f'{sum(said)} of {len(said)} checks passed')
    if all(said):
        import shutil
        shutil.rmtree(WORK)  # made by this run, a few lines up
    else:
        raise SystemExit(f'left for a look: {WORK}')


if __name__ == '__main__':
    main()
