"""The small pictures of the whole-book check, and look.html, the page that shows them beside both values. check.mjs starts it.

    cuts.py <cuts.json> <output folder>

Each cut is the strip with the operative's name and the line in question, one under the other, from the PDF page itself. Where
the line stands on another card, the sentence of the operative's own card that refers to it stands between the two.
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


def strips(parts: list) -> list:
    """What to cut, top to bottom. A part that lies inside another of the same page is not shown twice."""
    def holds(a: dict, b: dict) -> bool:
        p, q = a['box'], b['box']
        return a['pdf'] == b['pdf'] and a['page'] == b['page'] and q[1] >= p[1] and q[3] <= p[3] and q[0] >= p[0] and q[2] <= p[2]
    return [p for i, p in enumerate(parts) if not any(holds(o, p) and (j < i or not holds(p, o)) for j, o in enumerate(parts) if j != i)]


def join(found: list):
    from PIL import Image
    out = Image.new('RGB', (max(p.width for p in found), sum(p.height for p in found) + 4 * (len(found) - 1)), (255, 255, 255))
    y = 0
    for p in found:
        out.paste(p, (0, y))
        y += p.height + 4
    return out


STYLE = """body{background:#161618;color:#eee;font:16px/1.4 system-ui,sans-serif;margin:0 auto;max-width:1500px;padding:16px}
h1{font-size:24px}h2{color:#f4581c;border-bottom:1px solid #555;margin:32px 0 4px;font-size:20px}p{margin:4px 0 12px;color:#ccc}
.row{display:grid;grid-template-columns:minmax(280px,1fr) minmax(0,2fr);gap:16px;border-top:1px solid #444;padding:12px 0}
.row img{display:block;max-width:100%;background:#fff;margin:2px 0 14px}b{color:#fff}.v{display:grid;grid-template-columns:4em 1fr;gap:2px 8px;margin:6px 0;font-size:18px}
.v i{color:#aaa;font-style:normal;font-size:15px}.small{color:#aaa;font-size:13px;overflow-wrap:anywhere}.n{color:#f4581c;font-weight:bold}.note{border-left:4px solid #f4581c;padding-left:12px;color:#eee}"""


def page_of(job: dict) -> str:
    counts = job['counts']
    old = job['edition'] == 'kt18'
    out = ['<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Whole-book check</title>', f'<style>{STYLE}</style></head><body>',
           f'<h1>Whole-book check, {escape(job["edition"])}</h1>',
           f'<p>{counts["values"]} values: {counts["agreed"]} agreed, {counts["differs"]} differ, {counts["settled"]} settled, <b>{counts["not compared"]} not compared</b> (not-compared.tsv). A difference is a place to look, not a fault.</p>',
           f'<p class="note"><b>Conditions inside rule texts are not compared.</b> A limit such as "once per {"battle round" if old else "turning point"}" that our text lacks is not on this list, and nothing here says that a rule is complete.</p>',
           *(['<p class="note"><b>Points, wargear options and specialists are not compared.</b></p>',
              '<p class="note"><b>A weapon that one model lacks is not named</b> when another model of the team has it, nor one on a model that may not carry it: who may carry what stands in sentences.</p>',
              '<p class="note">Most of the values that are not compared belong to models without a datasheet the tool can use: twelve Commanders sold on a card, four Space Wolves, and two models that the books of their faction do not print.</p>'] if old else []),
           '<p>A number belongs to its place and stays with it from run to run in this folder. Gaps are entries that have gone.</p>']
    last = None
    for group in job['groups']:
        if group['section'] != last:
            last = group['section']
            name, says = job['sections'][last]
            out.append(f'<h2>{escape(name)}</h2><p>{escape(says)}</p>')
        some = group['members']
        first = some[0]
        marks = sorted({m for c in some for m in c['marks']})
        out.append('<div class="row"><div>')
        out.append(f'<b>{escape(first["team"])}</b>{f", {len(some)} times" if len(some) > 1 else ""}<br>{escape(first["what"])}')
        out.append(f'<div class="v"><i>site</i><b>{escape(str(first["site"])) or "-"}</b><i>book</i><b>{escape(str(first["book"])) or "-"}</b></div>')
        if first.get('reason'):
            out.append(f'<div>{escape(first["reason"])}</div>')
        if marks:
            out.append(f'<div class="small">{escape("; ".join(marks))}</div>')
        out.append('</div><div>')
        for c in some:
            out.append(f'<div id="n{c["number"]}"><span class="n">{c["number"]}</span> <b>{escape(c["operative"] or "the team")}</b> <span class="small">{escape(str(c["file"]))}, PDF page {c["page"]} &middot; {escape(c["at"])}</span></div>')
            out.append(f'<img loading="lazy" src="cuts/{escape(c["cut"])}" alt="{escape(c["operative"] or c["team"])}, PDF page {c["page"]}">')
        out.append('</div></div>')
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
    members = [c for g in job['groups'] for c in g['members']]
    wanted = defaultdict(lambda: defaultdict(list))
    found: dict = {}
    for c in members:
        for n, part in enumerate(strips(c['parts'])):
            wanted[part['pdf']][part['page']].append((c['number'], n, part['box']))
    for pdf, pages in wanted.items():
        doc = pypdfium2.PdfDocument(pdf)
        for number, some in sorted(pages.items()):
            picture = doc[number - 1].render(scale=SCALE / HALF).to_pil().convert('RGB')
            for entry, n, (x0, y0, x1, y1) in some:
                frame = [max(0, int(x0 / HALF) - EDGE), max(0, int(y0 / HALF) - EDGE // 2), min(picture.width, int(x1 / HALF) + EDGE), min(picture.height, int(y1 / HALF) + EDGE // 2)]
                if frame[2] > frame[0] and frame[3] > frame[1]:
                    found.setdefault(entry, {})[n] = picture.crop(frame)
        doc.close()
    failed = []
    for c in members:
        parts = found.get(c['number'])
        if parts:
            join([parts[n] for n in sorted(parts)]).save(out / 'cuts' / c['cut'])
        else:
            failed.append(c['cut'])
    (out / 'look.html').write_text(page_of(job), encoding='utf8', newline='\n')
    print(json.dumps({'cuts': len(members) - len(failed), 'failed': failed}))
    return 2 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
