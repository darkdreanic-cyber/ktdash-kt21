#!/usr/bin/env python3
"""
Cut the KT18, KT24 and community killzone maps out of the owner's own PDFs and pictures.

    python -I extract_maps.py --src DIR --out DIR [--work DIR] [--qa DIR] [--only PACK,PACK]

--src holds the sources under the short names used in packs.json. The KT21 maps came from the older
extract_maps.py of the offline build; this follows the same method and writes the same entries.

Writes <out>/<pack>/NN.jpg, NN-thumb.jpg and <out>/maps-<pack>.json. Needs pdftoppm and ImageMagick.
Each map has a rough place on its page (fractions: left, top, right, bottom). The board's edges are
then found by brightness, keeping the killzone's own shape. --qa writes sheets with the found boards
outlined, to be checked by eye.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAX_W, THUMB_W, AN_BOARD = 1200, 360, 620
PDFTOPPM = shutil.which('pdftoppm') or r'C:\Program Files\Calibre2\app\bin\pdftoppm.exe'


def run(cmd, binary=False):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=not binary)
    if r.returncode:
        raise RuntimeError(' '.join(map(str, cmd[:4])) + '\n' + str(r.stderr)[-400:])
    return r.stdout


def size(p):
    return tuple(int(v) for v in run(['magick', 'identify', '-format', '%w %h', p]).split())


def refine(w, h, data, rect, want, tol, reach):
    x0, y0, x1, y1 = rect[0] * w, rect[1] * h, rect[2] * w, rect[3] * h
    bw, bh = x1 - x0, y1 - y0
    rx, ry, k = int(reach * bw), int(reach * bh), 3

    def strip(vertical, c, a, b, sign):
        """Mean brightness change across an edge line, counted only where most of the line agrees."""
        tot = n = 0
        for v in range(a, b, 2):
            if vertical:
                i = v * w + c
                d = sum(data[i + j] - data[i - j] for j in range(1, k + 1))
            else:
                i = c * w + v
                d = sum(data[i + j * w] - data[i - j * w] for j in range(1, k + 1))
            # a border line darker or brighter than both sides counts as well
            d2 = data[i] * 2 - (data[i + 3] + data[i - 3] if vertical else data[i + 3 * w] + data[i - 3 * w])
            tot += max(-90, min(90, d * sign)) * 0.5 + min(120, abs(d2)) * 0.8
            n += 1
        return tot / max(1, n)

    def peaks(vertical, centre, r, a, b, sign, limit):
        lo, hi = max(k + 1, int(centre) - r), min(limit - k - 2, int(centre) + r)
        vals = [(strip(vertical, c, a, b, sign), c) for c in range(lo, hi)]
        out = []
        for i, (v, c) in enumerate(vals):
            if v > 0 and v >= max(q[0] for q in vals[max(0, i - 2):i + 3]):
                out.append((v, c))
        out.sort(reverse=True)
        out = out[:8]
        top = out[0][0] if out else 1
        return [(c, v / top) for v, c in out]

    ya, yb = int(y0 + .1 * bh), int(y1 - .1 * bh)
    xa, xb = int(x0 + .1 * bw), int(x1 - .1 * bw)
    ins = [data[y * w + x] for y in range(ya, yb, 9) for x in range(xa, xb, 9)]
    oy0, oy1 = max(0, int(y0 - .06 * bh)), min(h - 1, int(y1 + .06 * bh))
    out_ = [data[oy * w + x] for oy in (oy0, oy1) for x in range(xa, xb, 5)]
    dark = 1 if sum(out_) / len(out_) > sum(ins) / len(ins) else -1   # page brighter than board
    L = peaks(True, x0, rx, ya, yb, -dark, w)
    R = peaks(True, x1, rx, ya, yb, dark, w)
    T = peaks(False, y0, ry, xa, xb, -dark, h)
    B = peaks(False, y1, ry, xa, xb, dark, h)
    best = None
    for l, sl in L:
        for r, sr in R:
            if r - l < .7 * bw:
                continue
            for t, st in T:
                for b, sb in B:
                    if b - t < .7 * bh:
                        continue
                    err = abs((r - l) / (b - t) / want - 1)
                    if err > tol:
                        continue
                    s = sl + sr + st + sb - err * 12
                    if best is None or s > best[0]:
                        best = (s, l, t, r, b)
    if not best:
        return rect, False
    _, l, t, r, b = best
    return (l / w, t / h, r / w, b / h), True


def page_png(src, work, page, width):
    out = work / f'{src.stem}-{page}-{width}.jpg'
    if not out.is_file():
        run([PDFTOPPM, '-jpeg', '-jpegopt', 'quality=94', '-scale-to-x', width, '-scale-to-y', -1, '-f', page, '-l', page, '-singlefile', src,
             str(out)[:-4]])
    return out


def one(job):
    src, work, out, pack, i, m = job
    work, out = Path(work), Path(out)
    page = m.get('page', 1)
    f = Path(src) / m.get('file', pack.get('file'))
    img = page_png(f, work, page, m.get('width', pack.get('width', 2600))) if f.suffix == '.pdf' else f
    rot = m.get('rotatePage', pack.get('rotatePage', 0))
    if rot:
        turned = work / f'{f.stem}-{page}-{i}-r{rot}.jpg'
        run(['magick', img, '-rotate', rot, turned])
        img = turned
    W, H = size(img)
    rect = m['rect']
    board = m.get('board', pack['board'])
    shape = m.get('drawn', pack.get('drawn')) if 'board' not in m or 'drawn' in m else None
    want = shape or board[0] / board[1]
    ok = True
    if not m.get('fixed', pack.get('fixed')):
        aw = min(W, int(AN_BOARD / (rect[2] - rect[0])))
        raw = run(['magick', img, '-resize', f'{aw}x', '-colorspace', 'Gray', '-depth', '8', 'gray:-'], True)
        ah = len(raw) // aw
        rect, ok = refine(aw, ah, raw, rect, want, pack.get('tol', .02), m.get('reach', pack.get('reach', .07)))
    bx0, by0, bx1, by1 = rect[0] * W, rect[1] * H, rect[2] * W, rect[3] * H
    pad = m.get('pad', pack.get('pad', .035))
    mx = my = pad * max(bx1 - bx0, by1 - by0)
    cx0, cy0, cx1, cy1 = max(0, int(bx0 - mx)), max(0, int(by0 - my)), min(W, int(bx1 + mx)), min(H, int(by1 + my))
    cw, ch = cx1 - cx0, cy1 - cy0
    turn = m.get('turn', pack.get('turn', 0))       # 270: a sideways card made upright
    b = [bx0 - cx0, by0 - cy0, bx1 - bx0, by1 - by0]
    if turn == 270:
        b = [b[1], cw - b[0] - b[2], b[3], b[2]]
        cw2, ch2 = ch, cw
        board = [board[1], board[0]]
    else:
        cw2, ch2 = cw, ch
    s = min(1.0, MAX_W / max(cw2, ch2))
    ow, oh = round(cw2 * s), round(ch2 * s)
    d = out / pack['id']
    d.mkdir(parents=True, exist_ok=True)
    name, th = d / f'{i + 1:02d}.jpg', d / f'{i + 1:02d}-thumb.jpg'
    run(['magick', img, '-crop', f'{cw}x{ch}+{cx0}+{cy0}', '+repage'] + (['-rotate', turn] if turn else []) +
        ['-resize', f'{ow}x{oh}!', '-strip', '-interlace', 'Plane', '-sampling-factor', '4:2:0', '-quality', '77', name])
    run(['magick', name, '-resize', f'{THUMB_W}x', '-strip', '-quality', '72', th])
    e = {'id': f"{pack['id']}-{i + 1:02d}", 'pack': pack['id'], 'packName': pack['name'], 'page': page, 'n': i + 1,
         'title': m['title'], 'killzone': m.get('killzone', pack.get('killzone')), 'boardInches': board,
         'note': m.get('note', pack.get('note', '')), 'image': f"{pack['id']}/{i + 1:02d}.jpg",
         'thumb': f"{pack['id']}/{i + 1:02d}-thumb.jpg", 'size': [ow, oh], 'board': [round(v * s, 1) for v in b]}
    return e, ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--work', required=True)
    ap.add_argument('--qa', default='')
    ap.add_argument('--only', default='')
    a = ap.parse_args()
    packs = json.loads((HERE / 'packs.json').read_text(encoding='utf-8'))['packs']
    only = set(filter(None, a.only.split(',')))
    packs = [p for p in packs if not only or p['id'] in only]
    out, work = Path(a.out), Path(a.work)
    out.mkdir(parents=True, exist_ok=True)
    work.mkdir(parents=True, exist_ok=True)
    # render each page once, before the maps that share it
    pages = {(p.get('file') if 'file' not in m else m['file'], m.get('page', 1), m.get('width', p.get('width', 2600)))
             for p in packs for m in p['maps']}
    with ProcessPoolExecutor(16) as ex:
        list(ex.map(page_png, *zip(*[(Path(a.src) / f, work, pg, w) for f, pg, w in pages if f.endswith('.pdf')])) if
             any(f.endswith('.pdf') for f, _, _ in pages) else [])
        res = list(ex.map(one, [(a.src, a.work, a.out, p, i, m) for p in packs for i, m in enumerate(p['maps'])]))
    for p in packs:
        mine = [e for e, _ in res if e['pack'] == p['id']]
        (out / f"maps-{p['id']}.json").write_text(json.dumps(mine, ensure_ascii=False), encoding='utf-8')
    bad = [e['id'] for e, ok in res if not ok]
    print(len(res), 'maps; edges not found:', ' '.join(bad) or 'none')
    if a.qa:
        qa = Path(a.qa)
        qa.mkdir(parents=True, exist_ok=True)
        args = []
        for e, ok in res:
            x, y, w, h = e['board']
            t = qa / (e['id'] + '.png')
            args.append((t, e, ok, x, y, w, h, str(out)))
        with ProcessPoolExecutor(16) as ex:
            list(ex.map(tile, args))
        n = 0
        for s in range(0, len(args), 42):
            n += 1
            cmd = ['magick', 'montage', '-pointsize', '11']
            for t, e, ok, *_ in args[s:s + 42]:
                cmd += ['-label', ('' if ok else 'CHECK ') + e['id'] + '\n' + e['title'][:34], t]
            run(cmd + ['-tile', '7x', '-geometry', '340x300+3+3', qa / f'sheet{n:02d}.jpg'])
        print(n, 'check sheets')


def tile(t):
    p, e, ok, x, y, w, h, out = t
    run(['magick', Path(out) / e['image'], '-fill', 'none', '-stroke', '#ff00ff', '-strokewidth', '3', '-draw',
         f'rectangle {x},{y} {x + w},{y + h}', '-resize', '340x300', p])


if __name__ == '__main__':
    main()
