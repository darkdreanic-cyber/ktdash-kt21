"""The small pictures of the whole-book check, and look.html, the page that shows them beside both values. check.mjs starts it.

    cuts.py <cuts.json> <output folder>

Each cut is the strip with the operative's name and the line in question, one under the other, from the PDF page itself.
Everything goes into the output folder, outside of both repositories. The PDFs are only read.
"""
import json
import sys
from collections import defaultdict
from html import escape
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import SCALE, be_kind, no_network  # noqa: E402

HALF = 2  # the cuts are drawn at 150 dpi; all places are at 300
EDGE = 12


def strips(head: list | None, box: list | None) -> list:
    """What to cut, top to bottom. One strip where the two lie in each other."""
    if not box or not head:
        return [b for b in (head, box) if b]
    def holds(a: list, b: list) -> bool:
        return b[1] >= a[1] and b[3] <= a[3] and b[0] >= a[0] and b[2] <= a[2]
    if holds(head, box):
        return [head]
    if holds(box, head):
        return [box]
    return [head, box]


def cut(page, parts: list):
    from PIL import Image
    width, height = page.size
    found = []
    for x0, y0, x1, y1 in parts:
        frame = [max(0, int(x0 / HALF) - EDGE), max(0, int(y0 / HALF) - EDGE // 2), min(width, int(x1 / HALF) + EDGE), min(height, int(y1 / HALF) + EDGE // 2)]
        if frame[2] > frame[0] and frame[3] > frame[1]:
            found.append(page.crop(frame))
    if not found:
        return None
    out = Image.new('RGB', (max(p.width for p in found), sum(p.height for p in found) + 4 * (len(found) - 1)), (255, 255, 255))
    y = 0
    for p in found:
        out.paste(p, (0, y))
        y += p.height + 4
    return out


SECTIONS = [
    ('Numbers, rules and bases', 'Values the page prints otherwise.'),
    ('Keywords', 'Named is what stands on one side only. The whole line is one value.'),
    ('Names', 'The line was found by a near name.'),
    ('Spelling only', 'A hyphen, a space, an "and", an accent or a plural. No wrong number.'),
    ('Label only', 'One side has a word in brackets, such as (melee), and the other has not.'),
    ('Only on the page', 'The page has it, the site has not.'),
    ('Not read', 'The card was found, this value on it was not read. Not a difference: look at the page.'),
]


def section(c: dict) -> int:
    marks = c['marks']
    if c['list'] != 'differs':
        return 6
    if 'only on the page' in marks:
        return 5
    if c['what'] == 'keywords':
        return 1
    if 'label' in marks:
        return 4
    if 'spelling' in marks:
        return 3
    if 'near name' in marks or c['what'] == 'name' or c['what'].startswith('name of'):
        return 2
    return 0


def groups(cuts: list) -> list:
    """The same difference in one team is shown once, with every operative named."""
    out: dict = {}
    for c in cuts:
        key = (section(c), c['team'], c['what'], str(c['site']), str(c['book']), c.get('reason') or '')
        out.setdefault(key, []).append(c)
    return sorted(out.items(), key=lambda kv: kv[0][0])


STYLE = """body{background:#161618;color:#eee;font:16px/1.4 system-ui,sans-serif;margin:0 auto;max-width:1500px;padding:16px}
h1{font-size:24px}h2{color:#f4581c;border-bottom:1px solid #555;margin:32px 0 4px;font-size:20px}p{margin:4px 0 12px;color:#ccc}
.row{display:grid;grid-template-columns:minmax(280px,1fr) minmax(0,2fr);gap:16px;border-top:1px solid #444;padding:12px 0}
.row img{max-width:100%;background:#fff}b{color:#fff}.v{display:grid;grid-template-columns:4em 1fr;gap:2px 8px;margin:6px 0;font-size:18px}
.v i{color:#aaa;font-style:normal;font-size:15px}.small{color:#aaa;font-size:13px;overflow-wrap:anywhere}"""


def page_of(job: dict) -> str:
    counts = job['counts']
    out = ['<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Whole-book check</title>', f'<style>{STYLE}</style></head><body>',
           f'<h1>Whole-book check, {escape(job["edition"])}</h1>',
           f'<p>{counts["values"]} values: {counts["agreed"]} agreed, {counts["differs"]} differ, {counts["settled"]} settled, <b>{counts["not compared"]} not compared</b> (not-compared.tsv). A difference is a place to look, not a fault.</p>']
    last = None
    for (sect, team, what, site, book, reason), some in groups(job['cuts']):
        if sect != last:
            out.append(f'<h2>{escape(SECTIONS[sect][0])}</h2><p>{escape(SECTIONS[sect][1])}</p>')
            last = sect
        first = some[0]
        who = ', '.join(escape(c['operative'] or 'the team') for c in some)
        marks = sorted({m for c in some for m in c['marks']})
        out.append('<div class="row"><div>')
        out.append(f'<b>{escape(team)}</b> {f"{len(some)} times: " if len(some) > 1 else ""}{who}<br>{escape(what)}')
        out.append(f'<div class="v"><i>site</i><b>{escape(site) or "-"}</b><i>book</i><b>{escape(book) or "-"}</b></div>')
        if reason:
            out.append(f'<div>{escape(reason)}</div>')
        if marks:
            out.append(f'<div class="small">{escape("; ".join(marks))}</div>')
        out.append(f'<div class="small">{escape(str(first["file"]))}, PDF page {first["page"]}</div>')
        out.append(''.join(f'<div class="small">{escape(c["at"])}</div>' for c in some))
        out.append(f'</div><div><img loading="lazy" src="cuts/{escape(first["cut"])}" alt="PDF page {first["page"]}"></div></div>')
    out.append('</body></html>')
    return '\n'.join(out)


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    import pypdfium2
    be_kind()
    no_network()
    job = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
    out = Path(sys.argv[2])
    (out / 'cuts').mkdir(parents=True, exist_ok=True)
    wanted = defaultdict(lambda: defaultdict(list))
    for c in job['cuts']:
        wanted[c['pdf']][c['page']].append(c)
    drawn, failed = 0, []
    for pdf, pages in wanted.items():
        doc = pypdfium2.PdfDocument(pdf)
        for number, some in sorted(pages.items()):
            picture = doc[number - 1].render(scale=SCALE / HALF).to_pil().convert('RGB')
            for c in some:
                image = cut(picture, strips(c.get('head'), c.get('box')))
                if image is None:
                    failed.append(c['cut'])
                    continue
                image.save(out / 'cuts' / c['cut'])
                drawn += 1
        doc.close()
    (out / 'look.html').write_text(page_of(job), encoding='utf8', newline='\n')
    print(json.dumps({'cuts': drawn, 'failed': failed}))
    return 2 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
