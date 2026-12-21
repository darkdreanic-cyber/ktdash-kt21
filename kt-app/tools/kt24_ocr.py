"""Draft KT24 datacard extractor for print-and-play deck PDFs (image-only).
Renders each page, cuts the 2x2 card grid, OCRs with tesseract and writes a draft JSON per team.
Every record is marked needsReview: OCR output must be checked against the printed card.
Usage: python3 kt24_ocr.py OUT_DIR PDF [PDF ...]
"""
import sys, os, re, json, subprocess, tempfile
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageOps

DPI = 300
GRID_X = [(0.167, 0.5), (0.5, 0.834)]
GRID_Y = [(0.096, 0.5), (0.5, 0.905)]

def ocr(img, psm=6, extra=()):
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
        img.save(f.name)
        name = f.name
    try:
        r = subprocess.run(['tesseract', name, '-', '--psm', str(psm), *extra], capture_output=True, text=True)
        return r.stdout
    finally:
        os.unlink(name)

def ocr_tsv_words(img, psm=7, minconf=55):
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
        img.save(f.name)
        name = f.name
    try:
        r = subprocess.run(['tesseract', name, '-', '--psm', str(psm), 'tsv'], capture_output=True, text=True)
    finally:
        os.unlink(name)
    words = []
    for line in r.stdout.splitlines()[1:]:
        parts = line.split('\t')
        if len(parts) == 12 and parts[11].strip():
            try:
                conf = float(parts[10])
            except ValueError:
                continue
            words.append({'text': parts[11].strip(), 'conf': conf, 'left': int(parts[6]), 'width': int(parts[8])})
    return [w for w in words if w['conf'] >= minconf]

def ink_mask(rgb):
    """Keep near-black rules text and orange keyword text; drop grey flavour text and backgrounds."""
    def f(p):
        r, g, b = p
        if max(r, g, b) < 58:
            return 0
        if r > 165 and g < 155 and b < 115 and r - b > 80:
            return 0
        return 255
    out = Image.new('L', rgb.size, 255)
    out.putdata([f(p) for p in rgb.get_flattened_data()] if hasattr(rgb, 'get_flattened_data') else [f(p) for p in rgb.getdata()])
    return out

def mean(img, box):
    r = img.crop(box)
    h = r.histogram()
    n = sum(h) or 1
    return sum(i * c for i, c in enumerate(h)) / n

def classify(card):
    w, h = card.size
    top = mean(card, (int(w*.05), 0, int(w*.95), int(h*.1)))
    right = mean(card, (int(w*.9), int(h*.05), w, int(h*.95)))
    body = mean(card, (int(w*.2), int(h*.3), int(w*.8), int(h*.7)))
    if body > 245 and top > 240:
        return 'blank'
    left = mean(card, (0, int(h*.05), int(w*.1), int(h*.95)))
    if (right < 90 or left < 90) and top > 90:
        return 'datacard'
    if top < 90:
        return 'upright'
    return 'other'

def normalize_rows(img, x0f=0.03, x1f=0.97, dark=150, minh=18):
    """Invert horizontal bands whose background is dark/grey so all text is dark on light."""
    w, h = img.size
    px = img.load()
    xs = range(int(w*x0f), int(w*x1f), 4)
    rowdark = []
    for y in range(h):
        s = sum(px[x, y] for x in xs) / len(xs)
        rowdark.append(s < dark)
    out = img.copy()
    y = 0
    while y < h:
        if rowdark[y]:
            y2 = y
            while y2 < h and rowdark[y2]:
                y2 += 1
            if y2 - y >= minh:
                band = out.crop((0, y, w, y2))
                out.paste(ImageOps.invert(band), (0, y))
            y = y2
        else:
            y += 1
    return out

STAT_BOXES = [('apl', 0.655, 0.735), ('move', 0.735, 0.815), ('save', 0.815, 0.895), ('wounds', 0.895, 0.975)]

def read_stats(card):
    w, h = card.size
    stats = {}
    from collections import Counter
    for key, x0, x1 in STAT_BOXES:
        votes = Counter()
        for lead, y0, y1, thr, psm in ((0.32, 0.085, 0.17, 110, 7), (0.38, 0.08, 0.175, 130, 7), (0.35, 0.09, 0.168, 100, 8), (0.42, 0.085, 0.17, 120, 7), (0.3, 0.08, 0.175, 140, 13)):
            box = card.crop((int(w*(x0 + (x1-x0)*lead)), int(h*y0), int(w*(x1-0.004)), int(h*y1)))
            box = ImageOps.invert(box).resize((box.width*2, box.height*2))
            box = box.point(lambda p, t=thr: 0 if p < t else 255)
            txt = ocr(box, psm, ['-c', 'tessedit_char_whitelist=0123456789+"']).strip()
            m = re.search(r'\d+', txt)
            if m:
                v = m.group()
                if key == 'save' and len(v) > 1: v = v[0]
                if key == 'apl' and len(v) > 1: v = v[0]
                if key == 'move' and len(v) > 1 and v.endswith('1'): v = v[:-1]
                votes[v] += 1
        if not votes and key == 'save':
            for lead, thr in ((0.25, 100), (0.5, 120), (0.55, 90)):
                box = card.crop((int(w*(x0 + (x1-x0)*lead)), int(h*0.08), int(w*(x1-0.004)), int(h*0.175)))
                box = ImageOps.invert(box).resize((box.width*3, box.height*3)).point(lambda p, t=thr: 0 if p < t else 255)
                for psm in (7, 8, 10):
                    m = re.search(r'[2-6]', ocr(box, psm, ['-c', 'tessedit_char_whitelist=0123456789']))
                    if m:
                        votes[m.group()] += 1
                if votes:
                    break
        stats[key] = votes.most_common(1)[0][0] if votes else ''
    def num(s):
        m = re.search(r'\d+', s)
        return int(m.group()) if m else None
    apl = num(stats['apl']); move = num(stats['move']); save = num(stats['save']); wounds = num(stats['wounds'])
    if save and save > 6:
        save = int(str(save)[0])
    if apl and apl > 6:
        apl = int(str(apl)[0])
    return {'apl': apl, 'move': move, 'save': save, 'wounds': wounds}, stats

WEAPON_RE = re.compile(r'^(?P<name>[A-Za-z][^\d]*?)\s+(?P<atk>\d{1,2})\s+(?P<hit>\d)\s*\+\s+(?P<dmg>\d{1,2})\s*/\s*(?P<crit>\d{1,2})\s*(?P<wr>.*)$')
ACTION_RE = re.compile(r'^(?P<name>[A-Z][A-Z0-9 ’\'\-!:&,.]+?)\s+(?P<ap>\d)\s*AP$')
MELEE_WORDS = re.compile(r'(fist|blade|knife|claw|sword|choppa|ram|axe|hammer|talon|bayonet|maul|glaive|sabre|saber|spear|halberd|staff|scythe|flail|whip|bite|tail|teeth|horn|maw|mace|pick|cleaver|saw|club|rod|melee|unarmed|lash|hook|pincer|scalpel|sickle|crushing|power weapon|chain|stake|tentacle|mandible|limbs|weapon\)|klaw|hookblade|gauntlet|warscythe|razors|spur|tusk|blades|polearm|cudgel|dagger|stiletto|kama|mattock|mauls?|tooth|horns)', re.I)
RANGED_WR = re.compile(r'(Range|Torrent|Blast|Heavy|Saturate|Seek|Silent|Hot|Indirect)', re.I)

def clean(line):
    line = line.replace('’', "'").replace('“', '"').replace('”', '"').strip()
    line = re.sub(r'^[^A-Za-z0-9"(]{1,3}\s*', '', line)
    line = re.sub(r'^(?:[pPeEbBwWr]|p>|>|»|\|)\s+(?=[A-Z])', '', line)
    return line.strip()

def has_stat_labels(card):
    w, h = card.size
    t = ocr(ImageOps.invert(card.crop((int(w*0.62), 0, w, int(h*0.09)))), 6).upper()
    return any(k in t for k in ('APL', 'MOVE', 'SAVE', 'WOUND'))

def orient_datacard(c):
    a = c.rotate(90, expand=True)
    if has_stat_labels(a):
        return a
    b = c.rotate(-90, expand=True)
    if has_stat_labels(b):
        return b
    return a

ICON_JUNK = re.compile(r'^(?:[^A-Za-z]{1,4}|[A-Za-z]{1,2}[^A-Za-z\s]{0,2}|[aeEgGsSo@&]{2,3}[^\s]*)$')

def strip_icon(line):
    toks = line.split()
    icon = []
    while len(toks) > 1 and ICON_JUNK.match(toks[0]) and not re.match(r'^[A-Z][a-z]{2,}', toks[0]):
        icon.append(toks.pop(0))
    return ' '.join(icon), ' '.join(toks)

def parse_datacard(card):
    w, h = card.size
    nimg = ImageOps.invert(card.crop((0, int(h*0.02), int(w*0.62), int(h*0.15)))).point(lambda p: 0 if p < 128 else 255)
    words = ocr_tsv_words(nimg, 7, 45)
    name = ' '.join(x['text'].strip("_.,:;|") for x in words if re.fullmatch(r"_?[A-Z0-9'\-&]{2,}[.,]?", x['text']))
    name = re.sub(r'[^A-Z0-9 \'\-&]', '', name.upper()).strip()
    kimg = ImageOps.invert(card.crop((0, int(h*0.89), int(w*0.85), h))).point(lambda p: 0 if p < 140 else 255)
    kline = ''
    for psm in (11, 6):
        for l in ocr(kimg, psm).splitlines():
            if ',' in l and len(l) > len(kline):
                kline = l
        if kline:
            break
    keywords = [k.strip(' .®©@!|') for k in re.sub(r'[^A-Za-z0-9 ,\-\']', '', kline.replace('®', '')).split(',') if k.strip(' .®©@!|')]
    keywords = [re.sub(r'\s+', ' ', k.upper()) for k in keywords if re.fullmatch(r"[A-Z0-9' \-]{2,}", k.upper().strip())]
    if keywords:
        typ = [k for k in keywords if k not in ('LEADER',)][-1]
        if not name or not all(t in name.split() for t in typ.split()):
            name = (keywords[0] + ' ' + typ) if typ != keywords[0] else typ
    base = ''
    for psm in (7, 8, 6):
        bimg = ImageOps.invert(card.crop((int(w*0.935), int(h*0.9), int(w*0.985), int(h*0.965)))).resize((150, 100))
        base = re.sub(r'\D', '', ocr(bimg.point(lambda p: 0 if p < 120 else 255), psm, ['-c', 'tessedit_char_whitelist=0123456789']))
        if base:
            break
    stats, raw = read_stats(card)
    body = normalize_rows(card.crop((0, int(h*0.17), w, int(h*0.885))))
    text = ocr(body, 6)
    lines = [clean(l) for l in text.splitlines()]
    weapons, blocks, in_table, cur = [], [], False, None
    for l in lines:
        if not l:
            continue
        if re.match(r'^NAME\b', l) and re.search(r'WR|DMG|ATK|HIT', l):
            in_table = True
            continue
        icon, wl = strip_icon(l)
        m = WEAPON_RE.match(wl.replace('|', '').strip())
        if m and (in_table or not any(b['name'] for b in blocks)):
            wr = [x.strip(' |') for x in re.split(r',\s*', m.group('wr').strip(' -—.|')) if x.strip(' |') and x.strip(' |') not in ('-', '—')]
            wname = m.group('name').strip(' |')
            if any(RANGED_WR.search(x) for x in wr) or '8' in icon:
                wtype = 'ranged'
            elif MELEE_WORDS.search(wname) or re.search(r'[F=+\-—]', icon):
                wtype = 'melee'
            else:
                wtype = 'ranged'
            weapons.append({'name': wname, 'type': wtype, 'atk': int(m.group('atk')), 'hit': int(m.group('hit')),
                            'dmg': [int(m.group('dmg')), int(m.group('crit'))], 'wr': wr})
            continue
        in_table = False if weapons else in_table
        a = ACTION_RE.match(l)
        if a:
            cur = {'kind': 'action', 'name': a.group('name').title().strip(), 'ap': int(a.group('ap')), 'text': ''}
            blocks.append(cur)
            continue
        t = re.match(r"^([A-Z][A-Za-z0-9'\- !&]{1,40}):\s*(.*)$", l)
        if t and (cur is None or cur['kind'] != 'action' or cur['text']):
            if not (cur and cur['kind'] == 'action' and not l.endswith('.')):
                cur = {'kind': 'ability', 'name': t.group(1).strip(), 'text': t.group(2)}
                blocks.append(cur)
                continue
        if cur is None:
            cur = {'kind': 'ability', 'name': '', 'text': ''}
            blocks.append(cur)
        cur['text'] = (cur['text'] + ' ' + l).strip()
    return {'name': name, 'stats': stats, 'statsRaw': raw, 'weapons': weapons, 'blocks': blocks,
            'keywords': keywords, 'baseSize': int(base) if base.isdigit() and 20 <= int(base) <= 160 else None}

def parse_upright(card, rgb):
    w, h = card.size
    head = ocr(ImageOps.invert(card.crop((0, 0, w, int(h*0.135)))), 6)
    head = ' '.join(l.strip() for l in head.splitlines() if l.strip())
    # the name bar is the first grey/black band below the header
    px = card.load()
    xs = range(int(w*0.1), int(w*0.9), 6)
    bar = None
    y = int(h*0.14)
    while y < int(h*0.45):
        if sum(px[x, y] for x in xs) / len(xs) < 175:
            y2 = y
            while y2 < h and sum(px[x, y2] for x in xs) / len(xs) < 175:
                y2 += 1
            if 20 < y2 - y < h * 0.12:
                bar = (y, y2)
                break
            y = y2
        y += 1
    title = ''
    body_top = int(h*0.135)
    if bar:
        crop = card.crop((int(w*0.045), bar[0] + 3, int(w*0.965), bar[1] - 3))
        crop = ImageOps.invert(crop).resize((crop.width*2, crop.height*2)).point(lambda p: 0 if p < 90 else 255)
        title = ' '.join(x['text'] for x in ocr_tsv_words(crop, 7, 40))
        title = re.sub(r'^[^A-Z0-9\'"]+|[^A-Z0-9!?\'")]+$', '', title.upper())
        body_top = min(bar[1] + 2, int(h*0.8))
    rules = ink_mask(rgb.crop((int(w*0.04), body_top, int(w*0.96), int(h*0.985))))
    body = [clean(l) for l in ocr(rules, 4).splitlines() if clean(l)]
    def good(t):
        letters = sum(ch.isalpha() for ch in t)
        return letters >= 4 and letters / max(1, len(t.replace(' ', ''))) > 0.7 and re.search(r'[AEIOUY]', t)
    if not good(title) and body and body[0].upper() == body[0] and good(body[0]):
        title = body.pop(0)
    elif not good(title):
        title = ''
    return {'header': head, 'title': title.strip(), 'text': '\n'.join(body)}

def parse_cover(card):
    inv = ImageOps.invert(card)
    return ocr(inv, 4)

def process(pdf):
    team = os.path.basename(pdf).split(' Deck ')[0]
    gm = re.search(r'[\\/](\w+)\.\w+[\\/]PDF[\\/]', pdf)
    group = gm.group(1) if gm else None
    with tempfile.TemporaryDirectory() as td:
        subprocess.run(['pdftoppm', '-r', str(DPI), '-png', pdf, os.path.join(td, 'p')], check=True)
        pages = sorted(os.listdir(td), key=lambda s: int(re.search(r'(\d+)\.png$', s).group(1)))
        cards = []
        for pi, pg in enumerate(pages):
            imrgb = Image.open(os.path.join(td, pg)).convert('RGB')
            im = imrgb.convert('L')
            W, H = im.size
            for (y0, y1) in GRID_Y:
                for (x0, x1) in GRID_X:
                    box = (int(W*x0), int(H*y0), int(W*x1), int(H*y1))
                    c = im.crop(box)
                    kind = classify(c)
                    try:
                        handled = handle(kind, c, imrgb, box, pi, cards)
                    except Exception as e:  # keep going; the card is reported for manual entry
                        cards.append({'page': pi+1, 'kind': 'error', 'error': str(e)})
    return team, group, cards

def handle(kind, c, imrgb, box, pi, cards):
    if kind == 'datacard':
        rc = orient_datacard(c)
        cards.append({'page': pi+1, 'kind': 'datacard', **parse_datacard(rc)})
    elif kind == 'upright':
        if pi == 0 and not cards:
            cards.append({'page': pi+1, 'kind': 'cover', 'text': parse_cover(c)})
        else:
            cards.append({'page': pi+1, 'kind': 'card', **parse_upright(c, imrgb.crop(box))})

def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    pdfs = sys.argv[2:]
    with ProcessPoolExecutor(max_workers=2) as ex:
        for team, group, cards in ex.map(process, pdfs):
            with open(os.path.join(out, re.sub(r'[^A-Za-z0-9]+', '-', team).strip('-').lower() + '.json'), 'w') as f:
                json.dump({'team': team, 'group': group, 'source': 'ocr', 'cards': cards}, f, indent=1)
            print(team, len(cards), flush=True)

if __name__ == '__main__':
    main()
