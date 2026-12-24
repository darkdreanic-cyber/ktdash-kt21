"""What the book scripts share: where things are, and how a page becomes lines of text.

A page is a list of segments [x0, y0, x1, y1, text, confidence] in 300 dpi pixels, from the text layer or from a
reader. `rows` turns segments into the lines of p0001.txt. Nothing here corrects a word or a digit.
"""
import ctypes
import json
import math
import os
import re
import sys
import unicodedata
from pathlib import Path

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, 'reconfigure'):
        stream.reconfigure(encoding='utf8', errors='replace')

WORKSPACE = Path(os.environ.get('KTDASH_WORKSPACE', 'G:/Claude Code Environment'))
ENV = WORKSPACE / 'books-env'
OUT = Path(os.environ.get('KTDASH_BOOKS_TEXT', WORKSPACE / 'books-text'))
BOOKS = Path(os.environ.get('KTDASH_BOOKS', 'J:/40k/Warhammer 40,000/Kill Team all editions'))
EDITIONS = {'Kill Team 2021': 'kt21', 'Kill Team 2024': 'kt24', 'Kill Team 2018': 'kt18'}  # the order of the full read
DPI = 300
SCALE = DPI / 72

# Every cache stays on G, whoever starts the script
for name, folder in {'HF_HOME': 'hf', 'TORCH_HOME': 'torch', 'DOCTR_CACHE_DIR': 'doctr', 'TMP': 'tmp', 'TEMP': 'tmp', 'MPLCONFIGDIR': 'tmp'}.items():
    os.environ[name] = str(ENV / 'cache' / folder)


def write_json(path: Path, value) -> None:
    """Whole or not at all: a run that is cut off never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix + '.part')
    part.write_text(json.dumps(value, ensure_ascii=False, indent=None if isinstance(value, list) else 1), encoding='utf8')
    os.replace(part, path)


def layer(page) -> tuple[list, dict]:
    """The text layer of a pdfium page: its segments, and what tells a printed text from an old OCR pass."""
    import pypdfium2.raw as c
    tp = page.get_textpage()
    n = c.FPDFText_CountChars(tp)
    width, height = page.get_size()
    l, r, b, t = (ctypes.c_double() for _ in range(4))
    segments, cur, text = [], None, ''
    hidden = bad = seen = 0
    sideways = False
    fonts: dict[int, bool] = {}

    def flush():
        nonlocal cur, text
        # What lies off the page is not printed
        if cur and text.strip() and cur[3] > 0 and cur[1] < height and cur[2] > 0 and cur[0] < width:
            segments.append([round(cur[0] * SCALE), round((height - cur[3]) * SCALE), round(cur[2] * SCALE), round((height - cur[1]) * SCALE), text.strip(), None])
        cur, text = None, ''

    for i in range(n):
        code = c.FPDFText_GetUnicode(tp, i)
        ch = chr(code) if code < 0x110000 else '\ufffd'
        if ch in '\r\n':
            flush()
            continue
        if ch.isspace():
            text += ' ' if cur else ''
            continue
        seen += 1
        # pdfium gives U+0002 for a hyphen at a line's end
        if code == 2:
            ch = '-'
        elif c.FPDFText_HasUnicodeMapError(tp, i) == 1 or unicodedata.category(ch) in ('Cc', 'Co', 'Cn'):
            bad += 1
        obj = c.FPDFText_GetTextObject(tp, i)
        if obj and (c.FPDFTextObj_GetTextRenderMode(obj) == 3 or scanned_font(obj, fonts)):
            hidden += 1
        c.FPDFText_GetCharBox(tp, i, l, r, b, t)
        box = (l.value, b.value, r.value, t.value)
        upright = abs(math.sin(c.FPDFText_GetCharAngle(tp, i))) > 0.7  # a title that runs up or down the page
        if cur:
            if upright:
                size = max(cur[2] - cur[0], box[2] - box[0], 4)
                apart = not sideways or max(box[1] - cur[3], cur[1] - box[3]) > 1.2 * size or box[0] > cur[2] or box[2] < cur[0]
            else:
                size = max(cur[3] - cur[1], box[3] - box[1], 4)
                apart = sideways or box[0] - cur[2] > 1.2 * size or box[0] < cur[0] - size or box[1] > cur[3] or box[3] < cur[1]
            if apart:
                flush()
        cur = (min(cur[0], box[0]), min(cur[1], box[1]), max(cur[2], box[2]), max(cur[3], box[3])) if cur else box
        text += ch
        sideways = upright
    flush()
    tp.close()
    return segments, {'chars': seen, 'hidden': hidden, 'bad': bad}


def scanned_font(obj, known: dict[int, bool]) -> bool:
    """Acrobat's 'Paper Capture' shows its own OCR result in fonts it makes from the scan, named '*Tahoma-26096'."""
    import pypdfium2.raw as c
    font = c.FPDFTextObj_GetFont(obj)
    key = ctypes.cast(font, ctypes.c_void_p).value or 0
    if key not in known:
        name = ctypes.create_string_buffer(128)
        c.FPDFFont_GetBaseFontName(font, name, 128)
        known[key] = name.value.startswith(b'*')
    return known[key]


COMMON = set('the of a to and in is that it for with this your you are be can each as on by or an if one operative team kill from at not its more any has have when within all their which they was his he her were into but turning attack player model models weapon'.split())


KIND_RULE = 4  # one more when `layer` or `kind` changes: survey.py then looks at every book again


def kind(segments: list, about: dict) -> str:
    """none, hidden (an old OCR pass laid under or over a scan), garbled, or text (printed text: taken as it is)."""
    words = re.findall(r'[a-z]+', ' '.join(s[4] for s in segments).lower())
    if about['chars'] < 40 or len(words) < 8:
        return 'none'
    if about['hidden'] > 0.5 * about['chars']:
        return 'hidden'
    if about['bad'] > 0.02 * about['chars'] or (len(words) > 80 and sum(w in COMMON for w in words) < 0.06 * len(words)):
        return 'garbled'
    return 'text'


def _rows(segments: list) -> list[list]:
    out: list[list] = []
    for s in sorted(segments, key=lambda s: (s[1] + s[3]) / 2):
        mid, high = (s[1] + s[3]) / 2, max(s[3] - s[1], 1)
        for row in reversed(out[-6:]):
            if abs(row[0] - mid) < 0.45 * min(row[1], high):
                row[2].append(s)
                break
        else:
            out.append([mid, high, [s]])
    for row in out:
        row[2].sort(key=lambda s: s[0])
    return out


def rows(segments: list) -> list[str]:
    """Segments that stand side by side become one line; a wide gap (a table's cell, the next column) is ' | '."""
    lines = []
    for _, _, parts in _rows(segments):
        line = parts[0][4]
        for a, b in zip(parts, parts[1:]):
            line += (' | ' if b[0] - a[2] > 0.9 * min(a[3] - a[1], b[3] - b[1]) else ' ') + b[4]
        lines.append(line)
    return lines


def columns(segments: list) -> list[list]:
    """The same segments as chains read down each column, so that a sentence that wraps stays together."""
    chains: list[list] = []
    for s in sorted(segments, key=lambda s: (s[1], s[0])):
        best = None
        for ch in chains:
            a = ch[-1]
            high = max(a[3] - a[1], s[3] - s[1], 1)
            over = min(a[2], s[2]) - max(a[0], s[0])
            gap = s[1] - a[3]
            if over > 0.3 * min(a[2] - a[0], s[2] - s[0]) and -0.6 * high < gap < 1.3 * high and s[1] > a[1] + 0.4 * high:
                if best is None or over > best[0]:
                    best = (over, ch)
        if best:
            best[1].append(s)
        else:
            chains.append([s])
    return chains


def flow(segments: list) -> list[str]:
    return [' '.join(s[4] for s in ch) for ch in columns(lined(segments))]


def flow_lines(segments: list) -> list[str]:
    return [s[4] for ch in columns(lined(segments)) for s in ch]


def lined(segments: list) -> list:
    """Words that touch on one line as one segment: a reader that works word by word then reads like the others."""
    out = []
    for _, _, parts in _rows(segments):
        cur = None
        for s in parts:
            if cur and s[0] - cur[2] <= 0.9 * min(cur[3] - cur[1], s[3] - s[1]):
                cur = [cur[0], min(cur[1], s[1]), max(cur[2], s[2]), max(cur[3], s[3]), f'{cur[4]} {s[4]}', None]
                out[-1] = cur
            else:
                cur = list(s)
                out.append(cur)
    return out


LEVEL = str.maketrans({'’': "'", '‘': "'", '`': "'", '´': "'", '“': '"', '”': '"', '″': '"', '„': '"', '–': '-', '—': '-', '‐': '-', '‑': '-', '−': '-', '×': 'x', '⁄': '/', '∕': '/', '\u00ad': '', '\u00a0': ' '})


def level(text: str) -> str:
    """Case, ligatures and kinds of quote and dash made equal. For comparing only: never written to a page."""
    text = unicodedata.normalize('NFKC', text).translate(LEVEL).replace("''", '"').lower()
    return ''.join(ch for ch in unicodedata.normalize('NFKD', text) if not unicodedata.combining(ch))


def words(text: str) -> list[str]:
    return re.findall(r"[a-z]+(?:'[a-z]+)*", level(text))


NUMBER = re.compile(r'(?<![\w.])[+-]?\d+(?:[./]\d+)*(?:d\d+)?(?:\+|"|%)?(?![\w])|(?<![\w])\d*d\d+(?:[+-]\d+)?(?![\w])')


def numbers(text: str) -> list[str]:
    """Every number, and every token like 3+, 2", 4/5, D6. Spaces around them are levelled first: '6"of' holds 6"."""
    # Within a line only: two cells of a table are two numbers
    text = re.sub(r'(\d)[ ]*/[ ]*(\d)', r'\1/\2', re.sub(r'(\d)[ ]+(?=["+](?:\W|$))', r'\1', level(text)))
    text = re.sub(r'([a-z]{2,}|[a-z](?=\d+[+"/]))(?=\d)', r'\1 ', re.sub(r'(\d["+%]?)(?=[a-z]{2,})', r'\1 ', text))
    return NUMBER.findall(text)


def edge_numbers(segments: list) -> set[int]:
    """The numbers that stand alone near an edge of what is on the page: where a page number is printed."""
    if not segments:
        return set()
    x0, y0, x1, y1 = (f(s[i] for s in segments) for i, f in enumerate((min, min, max, max)))
    w, h = 0.08 * (x1 - x0), 0.08 * (y1 - y0)
    return {int(s[4]) for s in segments if re.fullmatch(r'[1-9]\d{0,2}', s[4]) and (s[2] < x0 + w or s[0] > x1 - w or s[3] < y0 + h or s[1] > y1 - h)}


def printed_pages(pages: dict[int, set[int]]) -> dict[int, int]:
    """PDF page: printed page, only where the number itself stands on the page and counts on with at least six pages
    nearby, or where the pages on both sides have theirs. A scan can lack pages, so there is no one rule for a book."""
    out = {}
    for n, here in pages.items():
        votes: dict[int, int] = {}
        for m in range(n - 12, n + 13):
            for v in pages.get(m, ()):
                votes[m - v] = votes.get(m - v, 0) + 1
        best = sorted(((votes[n - v], v) for v in here if votes[n - v] >= 7), reverse=True)
        if best and (len(best) == 1 or best[0][0] >= 1.5 * best[1][0]):
            out[n] = best[0][1]
    between = {n: out[n - 1] + 1 for n in pages if n not in out and n - 1 in out and out.get(n + 1) == out[n - 1] + 2}
    return out | between


def book_name(path: Path) -> str:
    return re.sub(r'[^\w ().,\[\]&+-]', '_', path.stem).strip(' .')


def load_books() -> list[dict]:
    file = OUT / 'books.json'
    if not file.exists():
        raise SystemExit(f'{file} is missing: run survey.py first')
    return json.loads(file.read_text(encoding='utf8'))['books']


def be_kind(threads: int = 2) -> None:
    """At most two processor cores, below normal priority: the other lanes go first."""
    import psutil
    p = psutil.Process()
    p.nice(psutil.BELOW_NORMAL_PRIORITY_CLASS if os.name == 'nt' else 10)
    p.cpu_affinity(p.cpu_affinity()[:threads] if len(p.cpu_affinity()) > threads else p.cpu_affinity())


def no_network() -> list[str]:
    """Refuse every connection of this process that leaves the PC, and prove it by trying one. Returns the attempts."""
    import socket
    tried: list[str] = []

    def refuse(self, address, *rest):
        tried.append(str(address))
        raise OSError(f'network refused by the book tools: {address}')

    def no_lookup(host, *rest, **kw):
        tried.append(str(host))
        raise socket.gaierror(f'network refused by the book tools: {host}')

    socket.socket.connect = refuse
    socket.socket.connect_ex = refuse
    socket.getaddrinfo = no_lookup
    socket.create_connection = refuse
    os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1')
    import urllib.request
    try:
        urllib.request.urlopen('https://pypi.org/simple/', timeout=5)
    except OSError:
        tried.clear()
        return tried
    raise SystemExit('the network was not refused')
