#!/usr/bin/env python3
"""
Terrain sets for the map tool's generator and template sheets (see terrain.py), and the merge into data/maps.js.

    python build_terrain.py --maps DIR --site DIR [--qa FILE]

--maps is the --out folder of extract_maps.py; --site is the ktdash-kt21 folder. Writes maps/terrain/<killzone>/*,
adds a footprint outline (inches) to every piece, the KT21 ones included, and merges packs, maps and terrain into data/maps.js.
"""
import argparse
import json
import math
import re
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import importlib.util
HERE = Path(__file__).resolve().parent
_s = importlib.util.spec_from_file_location('terrain', HERE / 'terrain.py')
terrain = importlib.util.module_from_spec(_s)
_s.loader.exec_module(terrain)
PP, CELL = 36, .5


def run(cmd, data=None):
    r = subprocess.run([str(c) for c in cmd], input=data, capture_output=True)
    if r.returncode:
        raise RuntimeError(r.stderr.decode('utf-8', 'replace')[-500:])
    return r.stdout


def grow(m, w, h, val, n):
    for _ in range(n):
        o = bytearray(m)
        for y in range(h):
            for x in range(w):
                i = y * w + x
                if m[i] != val and ((x and m[i - 1] == val) or (x < w - 1 and m[i + 1] == val) or (y and m[i - w] == val) or (y < h - 1 and m[i + w] == val)):
                    o[i] = val
        m = o
    return m


def areas(m, w, h, val):
    seen, out = bytearray(w * h), []
    for s in range(w * h):
        if m[s] == val and not seen[s]:
            q = [s]
            seen[s] = 1
            for i in q:
                x = i % w
                for j in (i - 1 if x else -1, i + 1 if x < w - 1 else -1, i - w, i + w):
                    if 0 <= j < w * h and m[j] == val and not seen[j]:
                        seen[j] = 1
                        q.append(j)
            out.append(q)
    return sorted(out, key=len, reverse=True)


def in_poly(x, y, poly):
    ins, j = False, len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins


def trace(m, w, h):
    """The outer border of the (one) area in m, as a polygon in pixels."""
    W = w + 1
    nxt = {}
    at = lambda x, y: 0 <= x < w and 0 <= y < h and m[y * w + x]
    for y in range(h):
        for x in range(w):
            if m[y * w + x]:
                if not at(x, y - 1): nxt.setdefault((x, y), []).append((x + 1, y))
                if not at(x + 1, y): nxt.setdefault((x + 1, y), []).append((x + 1, y + 1))
                if not at(x, y + 1): nxt.setdefault((x + 1, y + 1), []).append((x, y + 1))
                if not at(x - 1, y): nxt.setdefault((x, y + 1), []).append((x, y))
    best = []
    while nxt:
        s = next(iter(nxt))
        p, line = s, []
        while p in nxt:
            q = nxt[p].pop()
            if not nxt[p]:
                del nxt[p]
            line.append(p)
            p = q
            if p == s:
                break
        if len(line) > len(best):
            best = line
    return best


def simplify(pts, tol):
    if len(pts) < 4:
        return pts
    a = pts[0]
    k = max(range(len(pts)), key=lambda i: (pts[i][0] - a[0]) ** 2 + (pts[i][1] - a[1]) ** 2)

    def dp(p):
        stack, keep = [(0, len(p) - 1)], {0, len(p) - 1}
        while stack:
            i, j = stack.pop()
            (x0, y0), (x1, y1) = p[i], p[j]
            L = math.hypot(x1 - x0, y1 - y0) or 1e-9
            d, n = 0, 0
            for q in range(i + 1, j):
                e = abs((x1 - x0) * (y0 - p[q][1]) - (x0 - p[q][0]) * (y1 - y0)) / L
                if e > d:
                    d, n = e, q
            if d > tol:
                keep.add(n)
                stack += [(i, n), (n, j)]
        return [p[i] for i in sorted(keep)]
    return dp(pts[:k + 1])[:-1] + dp(pts[k:] + [a])[:-1]


def solid(m, w, h, joins):
    """One area without holes, joining parts that stand close together."""
    m = grow(m, w, h, 1, joins)
    m = grow(m, w, h, 0, joins)
    parts = areas(m, w, h, 1)
    out = bytearray(w * h)
    for i in parts[0]:
        out[i] = 1
    holes = [a for a in areas(out, w, h, 0) if not any(i < w or i >= w * h - w or i % w in (0, w - 1) for i in a)]
    for a in holes:
        for i in a:
            out[i] = 1
    return out


def finish(m, w, h, scale):
    """Footprint of a mask: size, outline (inches) and half-inch cells."""
    line = simplify(trace(m, w, h), .045 * scale)
    outline = [[round(x / scale, 2), round(y / scale, 2)] for x, y in line]
    return dict(outline=outline, cells=cells_of(outline, w / scale, h / scale))


def cells_of(outline, w, h):
    nx, ny = max(1, math.ceil(w / CELL - .3)), max(1, math.ceil(h / CELL - .3))
    rows = []
    for r in range(ny):
        row = ''
        for c in range(nx):
            n = sum(in_poly((c + (a + .5) / 5) * CELL, (r + (b + .5) / 5) * CELL, outline) for a in range(5) for b in range(5))
            row += '1' if n >= 6 else '0'
        rows.append(row)
    if not any('1' in r for r in rows):
        rows = ['1' * nx] * ny
    return rows


def cut(job):
    p, e, maps, dest = job
    b, (Wi, Hi), (x0, y0, x1, y1) = e['board'], e['boardInches'], p['box']
    sx, sy = b[2] / Wi, b[3] / Hi
    W0, H0 = round((x1 - x0) * PP), round((y1 - y0) * PP)
    cmd = ['magick', Path(maps) / e['image'], '-crop', f'{(x1 - x0) * sx:.0f}x{(y1 - y0) * sy:.0f}+{b[0] + x0 * sx:.0f}+{b[1] + y0 * sy:.0f}',
           '+repage', '-resize', f'{W0}x{H0}!', '-alpha', 'set']
    if p.get('clip'):
        pts = ' '.join(f'{(x - x0) * PP:.0f},{(y - y0) * PP:.0f}' for x, y in p['clip'])
        cmd += ['(', '-size', f'{W0}x{H0}', 'xc:none', '-fill', 'white', '-draw', 'polygon ' + pts, ')', '-compose', 'DstIn', '-composite']
    if p['rot']:
        cmd += ['-background', 'none', '-rotate', p['rot'], '+repage']
    tmp = Path(maps) / f"tmp-{p['kit']}-{p['id']}.miff"
    run(cmd + [tmp])
    w, h = (int(v) for v in run(['magick', 'identify', '-format', '%w %h', tmp]).split())
    d = run(['magick', tmp, '-depth', '8', 'rgba:-'])
    sm = run(['magick', tmp, '-blur', '0x1', '-depth', '8', 'rgba:-'])
    tmp.unlink()
    inside = bytearray(1 if d[4 * i + 3] > 200 else 0 for i in range(w * h))
    core = grow(inside, w, h, 0, 3)
    ring = [i for i in range(w * h) if inside[i] and (not core[i] or i % w < 3 or i % w > w - 4 or i < 3 * w or i >= w * (h - 3))]
    seen = {}
    for i in ring:
        seen.setdefault(tuple(sm[4 * i + c] // 24 for c in range(3)), []).append(i)
    bgs = []
    for v in seen.values():
        if len(v) > .02 * len(ring):
            bgs.append(tuple(sum(sm[4 * i + c] for i in v) / len(v) for c in range(3)))
    t2 = p.get('t', 40) ** 2
    m = bytearray(w * h)
    for i in range(w * h):
        if inside[i]:
            r, g, bl = sm[4 * i], sm[4 * i + 1], sm[4 * i + 2]
            m[i] = min((r - a) ** 2 + (g - q) ** 2 + (bl - c) ** 2 for a, q, c in bgs) > t2
    m = grow(m, w, h, 0, p.get('open', 1))      # grid and measuring lines
    m = grow(m, w, h, 1, p.get('open', 1))
    for ex0, ey0, ex1, ey1 in p.get('erase', ()):
        for y in range(max(0, round((ey0 - y0) * PP)), min(h, round((ey1 - y0) * PP))):
            for x in range(max(0, round((ex0 - x0) * PP)), min(w, round((ex1 - x0) * PP))):
                m[y * w + x] = 0
    m = bytearray(inside) if p.get('whole') else solid(m, w, h, 5)
    xs = [i % w for i in range(w * h) if m[i]]
    ys = [i // w for i in range(w * h) if m[i]]
    ax, ay, bx, by = min(xs), min(ys), max(xs) + 1, max(ys) + 1
    cw, ch = bx - ax, by - ay
    mm = bytearray(m[y * w + x] for y in range(ay, by) for x in range(ax, bx))
    px = bytearray()
    for y in range(ay, by):
        for x in range(ax, bx):
            i = y * w + x
            r, g, bl = d[4 * i:4 * i + 3]
            if p.get('grey'):
                r = g = bl = round(.3 * r + .59 * g + .11 * bl)
            px += bytes((r, g, bl, 255 if m[i] else 0))
    f = Path(dest) / f"{p['id']}.webp"
    f.parent.mkdir(parents=True, exist_ok=True)
    run(['magick', '-size', f'{cw}x{ch}', '-depth', '8', 'rgba:-', '-quality', '84', f], bytes(px))
    return dict(w=round(cw / PP, 2), h=round(ch / PP, 2), file=f.name, source=e['id'], **finish(mm, cw, ch, PP))


def drawn(p, dest):
    w, h = p['w'], p['h']
    outline = p.get('outline')
    shapes = p.get('shapes')
    if not outline:
        circles = [s for s in shapes or [] if s[0] == 'circle']
        if circles:
            m = bytearray(any(math.hypot((x + .5) / PP - s[2][0][0], (y + .5) / PP - s[2][0][1]) <= s[2][1] for s in circles)
                          for y in range(round(h * PP)) for x in range(round(w * PP)))
            outline = finish(m, round(w * PP), round(h * PP), PP)['outline']
        else:
            outline = [list(q) for q in terrain.box(0, 0, w, h)]
    body = ''
    pts = lambda q: ' '.join(f'{x:g},{y:g}' for x, y in q)
    for kind, col, q in shapes or [('poly', terrain.GREEN, outline)]:
        if kind == 'poly':
            body += f'<polygon points="{pts(q)}" fill="{col}" stroke="#14181f" stroke-width=".05"/>'
        elif kind == 'circle':
            body += f'<circle cx="{q[0][0]}" cy="{q[0][1]}" r="{q[1]}" fill="{col}" stroke="#14181f" stroke-width=".05"/>'
        else:
            dash = ' stroke-dasharray=".25 .2"' if kind == 'door' else ''
            body += f'<polyline points="{pts(q)}" fill="none" stroke="{col}" stroke-width=".22"{dash}/>'
    f = Path(dest) / f"{p['id']}.svg"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w * 40:g}" height="{h * 40:g}">{body}</svg>\n', encoding='utf-8', newline='\n')
    return dict(w=w, h=h, file=f.name, outline=[list(q) for q in outline], cells=cells_of(outline, w, h))


def old_outline(job):
    f, wi, hi = job
    s = 20
    w, h = round(wi * s), round(hi * s)
    d = run(['magick', f, '-alpha', 'extract', '-resize', f'{w}x{h}!', '-depth', '8', 'gray:-'])
    pad = 4
    W, H = w + 2 * pad, h + 2 * pad
    m = bytearray(W * H)
    for y in range(h):
        for x in range(w):
            m[(y + pad) * W + x + pad] = d[y * w + x] > 110
    m = solid(m, W, H, 3)
    line = simplify(trace(m, W, H), .05 * s)
    return [[round((x - pad) / s, 2), round((y - pad) / s, 2)] for x, y in line]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--maps', required=True)
    ap.add_argument('--site', required=True)
    ap.add_argument('--qa', default='')
    a = ap.parse_args()
    site = Path(a.site)
    js = (site / 'data/maps.js').read_text(encoding='utf-8')
    start = js.index('{', js.index('KT21MAPS'))
    data, end = json.JSONDecoder().raw_decode(js[start:])
    packs = json.loads((HERE / 'packs.json').read_text(encoding='utf-8'))['packs']
    mine = {p['id'] for p in packs}
    maps = {}
    for p in packs:
        maps[p['id']] = json.loads((Path(a.maps) / f"maps-{p['id']}.json").read_text(encoding='utf-8'))
    byid = {e['id']: e for v in maps.values() for e in v}

    out, jobs = [], []
    for k in terrain.KITS:
        dest = site / 'maps/terrain' / k['id']
        for p in k['pieces']:
            p['kit'] = k['id']
            if 'src' in p:
                jobs.append((p, byid[p['src']], a.maps, str(dest)))
    olds = [k for k in data['terrain']['killzones'] if k['id'] not in {x['id'] for x in terrain.KITS}]
    oldjobs = [(p, (str(site / 'maps' / p['image']), p['w'], p['h'])) for k in olds for p in k['pieces']]
    with ProcessPoolExecutor(12) as ex:
        res = dict(zip([(j[0]['kit'], j[0]['id']) for j in jobs], ex.map(cut, jobs)))
        for (p, _), o in zip(oldjobs, ex.map(old_outline, [j for _, j in oldjobs])):
            p['outline'] = o
    for k in olds:
        k['editions'] = ['kt21', 'kt24']      # KT24's Approved Ops are played on these too
        k.pop('edition', None)
    for k in terrain.KITS:
        pieces = []
        for p in k['pieces']:
            r = res.get((k['id'], p['id'])) or drawn(p, site / 'maps/terrain' / k['id'])
            q = dict(id=p['id'], name=p['name'], count=p['count'], traits=p['traits'], image=f"terrain/{k['id']}/{r['file']}",
                     w=r['w'], h=r['h'], cells=r['cells'], outline=r['outline'])
            if r.get('source'):
                q['source'] = r['source']
            if p.get('centre'):
                q['centre'] = True
            pieces.append(q)
        out.append({**{x: v for x, v in k.items() if x != 'pieces'}, 'pieces': pieces})
    data['terrain']['killzones'] = olds + out
    # the packs already there are KT21's, with CYRAC's boards for the KT24 Approved Ops
    data['packs'] = [p for p in data['packs'] if p['id'] not in mine]
    data['maps'] = [m for m in data['maps'] if m['pack'] not in mine]
    for p in data['packs']:
        p['edition'] = 'kt24' if p['id'].startswith('cyrac-') else 'kt21'
        if p['id'].startswith(('cyrac-', 'tpt-')):
            p['community'] = True
            p['credit'] = 'Can You Roll a Crit? (CYRAC)' if p['id'].startswith('cyrac-') else 'Turning Point Tactics'
    new = [{x: p[x] for x in ('id', 'name', 'killzone', 'edition', 'community', 'credit', 'link', 'licence') if x in p} for p in packs]
    data['packs'] += new
    for p in packs:
        data['maps'] += [{x: v for x, v in m.items() if x != 'page'} for m in maps[p['id']]]   # (their page is the PDF's, not the book's)
    # the books' maps come before the community's
    data['packs'].sort(key=lambda p: bool(p.get('community')) and p['edition'] != 'kt21')
    order = {p['id']: i for i, p in enumerate(data['packs'])}
    data['maps'].sort(key=lambda m: order[m['pack']])
    (site / 'data/maps.js').write_text(js[:start] + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + js[start + end:], encoding='utf-8', newline='\n')
    print(len(data['packs']), 'packs', len(data['maps']), 'maps', len(data['terrain']['killzones']), 'terrain sets')
    if a.qa:
        cmd = ['magick', 'montage', '-background', '#d8d8d0', '-pointsize', '12']
        for k in out:
            for p in k['pieces']:
                cmd += ['-label', f"{k['id']}/{p['id']}\n{p['w']}x{p['h']}", site / 'maps' / p['image']]
        run(cmd + ['-tile', '9x', '-geometry', '260x200+4+4', a.qa])


if __name__ == '__main__':
    main()
