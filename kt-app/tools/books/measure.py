"""How well does a reader read these books? Its reading of printed pages is compared with their own text layer.

    measure.py rapid-v6 doctr-parseq           the full sample, one table line per reader
    measure.py rapid-v6 --each 20              a quick look: 20 pages an edition
    measure.py rapid-v6 --worn                 the same pages made to look like a poor scan
    measure.py rapid-v6 --fresh 4518           another draw, of pages no earlier draw had: datacard pages and the rest apart

The pages are always read from their picture. The files in books-text/ cannot be scored: on a page with a printed layer
they hold that layer itself.

The answer key is printed text only: a layer left by an old OCR pass is no key (survey.py tells them apart). Every
Kill Team 2021 book is a scan, so that edition's key is its published update files and team booklets, which are not scans.
"""
import argparse
import random
import time
from collections import Counter
from pathlib import Path

from common import OUT, WORKSPACE, be_kind, kind, layer, level, load_books, no_network, numbers, rows, words, write_json

TUNED = 45  # the draw on which the cutting and the thresholds were tuned
SEED = 2045  # the draw that is reported: no setting was changed after it was first read
UPDATES = WORKSPACE / 'Kill Team 2021'
# Every datacard page of these teams is in the sample
TEAMS = {
    'kt21': ['Intercession Squad Rules', 'Scout Squad Rules'],
    'kt24': ['Kill team 3 teamrules Blooded_eng_02.10.24', 'Kill team 3 teamrules Kasrkin_eng_02.10.24'],
    'kt18': ['Kill Team - Daemons', 'Kill Team - Sisters of Silence'],
}
CARD = {'kt21': {'apl', 'ga', 'df', 'sv'}, 'kt24': {'apl', 'move', 'save', 'wounds'}, 'kt18': {'ws', 'bs', 'ld', 'sv'}}


def compare(key: str, got: str) -> dict:
    """Words and numbers of the key that `got` has, that it lacks, and that it has without the key."""
    out = {}
    for name, split in (('words', words), ('numbers', numbers)):
        a, b = Counter(split(key)), Counter(split(got))
        out[name] = {'key': sum(a.values()), 'found': sum((a & b).values()), 'missing': sorted((a - b).elements()), 'made_up': sorted((b - a).elements())}
    return out


def touch(a: list, b: list) -> bool:
    return min(a[2], b[2]) > max(a[0], b[0]) and min(a[3], b[3]) > max(a[1], b[1])


def once(segments: list) -> list:
    """Some files print bold as the same words twice in the same place. The picture shows them once, so the key has them once."""
    out, at = [], {}
    for s in segments:
        near = 0.3 * min(s[2] - s[0], s[3] - s[1])
        if any(all(abs(s[i] - o[i]) <= near for i in range(4)) for o in at.get(s[4], [])):
            continue
        at.setdefault(s[4], []).append(s)
        out.append(s)
    return out


def unhyphen(lines: list[str]) -> str:
    """The page as one text; a word cut by a hyphen at a line's end is made whole."""
    import re
    return re.sub(r'(?<=[a-z])-\n(?=[a-z])', '', '\n'.join(level(x) for x in lines))


def text_of(segments: list) -> str:
    # Down each column first, so that the hyphen at a line's end meets its other half
    from common import flow_lines
    return unhyphen(flow_lines(segments))


def sample(each: int, seed: int = SEED) -> list[tuple[str, str, int, str]]:
    """(edition, file, page, why): seeded, so that every reader sees the same pages."""
    import pypdfium2 as pdfium
    files: dict[str, list] = {'kt21': [], 'kt24': [], 'kt18': []}
    for b in load_books():
        if 'same_as' not in b:
            files[b['edition']].append((b['path'], [i + 1 for i, k in enumerate(b['kinds']) if k == 'text']))
    for p in sorted(UPDATES.rglob('*.pdf')):
        pdf = pdfium.PdfDocument(p)
        files['kt21'].append((p.as_posix(), [i + 1 for i in range(len(pdf)) if kind(*layer(pdf[i])) == 'text']))
        pdf.close()
    out = []
    for edition, have in files.items():
        picked = {}
        for file, pages in have:
            if Path(file).stem in TEAMS[edition]:
                pdf = pdfium.PdfDocument(file)
                for n in pages:
                    if CARD[edition] <= set(words(' '.join(s[4] for s in layer(pdf[n - 1])[0]))):
                        picked[file, n] = 'datacard'
                pdf.close()
        pool = [(f, n) for f, pages in have for n in pages if (f, n) not in picked]
        for f, n in random.Random(seed).sample(pool, min(each, len(pool))):
            picked[f, n] = 'drawn'
        out += [(edition, f, n, why) for (f, n), why in sorted(picked.items())]
    return out


def fresh(each: int, seed: int) -> list[tuple[str, str, int, str]]:
    """Up to `each` datacard pages and `each` others an edition, none of them in the draws above."""
    import pypdfium2 as pdfium
    used = {(f, n) for draw, s in ((1, TUNED), (5, TUNED), (8, TUNED), (110, TUNED), (110, SEED)) for _, f, n, _ in sample(draw, s)}
    pools: dict[tuple, list] = {(e, why): [] for e in CARD for why in ('datacard', 'other')}
    files = [(b['edition'], b['path'], b['kinds']) for b in load_books() if 'same_as' not in b]
    files += [('kt21', p.as_posix(), None) for p in sorted(UPDATES.rglob('*.pdf'))]
    for edition, file, kinds in files:
        if kinds and 'text' not in kinds:
            continue
        pdf = pdfium.PdfDocument(file)
        for i in range(len(pdf)):
            if (file, i + 1) in used or (kinds and kinds[i] != 'text'):
                continue
            segments, about = layer(pdf[i])
            if kinds or kind(segments, about) == 'text':
                card = CARD[edition] <= set(words(' '.join(s[4] for s in segments)))
                pools[edition, 'datacard' if card else 'other'].append((file, i + 1))
        pdf.close()
    print('pages to draw from:', {' '.join(k): len(v) for k, v in pools.items()}, flush=True)
    rng = random.Random(seed)
    return [(e, f, n, why) for (e, why), pool in pools.items() for f, n in sorted(rng.sample(pool, min(each, len(pool))))]


def run(name: str, pages: list, worn: bool) -> dict:
    import pypdfium2 as pdfium
    import torch

    from readers import READERS, Clock, full_size, pictures, shrunk
    reader, clock = READERS[name](), Clock()
    torch.cuda.reset_peak_memory_stats()
    start, results, batch = time.time(), [], []
    keys = {}
    for file in sorted({f for _, f, _, _ in pages}):
        pdf = pdfium.PdfDocument(file)
        for _, f, n, _ in pages:
            if f == file:
                segments = once(layer(pdf[n - 1])[0])
                keys[f, n] = (segments, text_of(segments), shrunk(pdf[n - 1]))
        pdf.close()

    def flush():
        read = clock.read(reader, [b[1] for b in batch])
        for (edition, file, n, why), segments, lost in zip([b[0] for b in batch], read, reader.dropped):
            key, text, scale = keys[file, n]
            segments = full_size(segments, scale)
            r = {'edition': edition, 'file': file, 'page': n, 'why': why, 'dropped_lines': len(lost), **compare(text, text_of(segments))}
            # What the reader has where the layer has nothing: mostly print that is a picture, so no fault of the reader
            bare = Counter(x for s in segments if not any(touch(s, k) for k in key) for x in numbers(s[4]))
            r['numbers']['outside'] = sum((bare & Counter(r['numbers']['made_up'])).values())
            results.append(r)
        batch.clear()

    for p, (_, img) in zip(pages, pictures([(f, n, worn) for _, f, n, _ in pages])):
        if img is None:
            continue
        batch.append((p, img))
        if len(batch) == 4:
            flush()
    if batch:
        flush()
    return {'reader': reader.name, 'pages': len(results), 'a_minute': round(60 * clock.pages / clock.seconds), 'with_drawing': round(60 * clock.pages / (time.time() - start)),
            'memory_gb': round(torch.cuda.max_memory_reserved() / 1e9, 1), 'results': results}


def line(label: str, results: list) -> str:
    cells = []
    for what in ('words', 'numbers'):
        key = sum(r[what]['key'] for r in results)
        found = sum(r[what]['found'] for r in results)
        made = sum(len(r[what]['made_up']) for r in results)
        cells += [f'{found} of {key} ({100 * found / max(key, 1):.2f} %)', f'{made} ({100 * made / max(key, 1):.2f} %)']
    outside = sum(r['numbers']['outside'] for r in results)
    return f'| {label} | {len(results)} | ' + ' | '.join(cells) + f' | {outside} |'


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('readers', nargs='+')
    ap.add_argument('--each', type=int, default=110, help='pages drawn at random in each edition')
    ap.add_argument('--worn', action='store_true')
    ap.add_argument('--fresh', type=int, metavar='SEED', help='draw --each datacard pages and --each others an edition with this seed')
    a = ap.parse_args()
    be_kind()
    tried = no_network()
    pages = sample(a.each) if a.fresh is None else fresh(a.each, a.fresh)
    seen = {(f, n) for each in (1, 5, 8, 110) for _, f, n, _ in sample(each, TUNED)}
    print(len(pages), 'pages:', dict(Counter(f'{e} {why}' for e, _, _, why in pages)), flush=True)
    print('| Reader | Pages | Words found | Words made up | Numbers found | Numbers made up | of these where the layer is empty |\n|:--|--:|--:|--:|--:|--:|--:|')
    for name in a.readers:
        got = run(name, pages, a.worn)
        write_json(OUT / 'measure' / f"{name}{'-worn' if a.worn else ''}-{a.each}{'' if a.fresh is None else f'-seed{a.fresh}'}.json", got)
        print(line(got['reader'], got['results']))
        for e in ('kt21', 'kt24', 'kt18'):
            print(line(f'  {e}', [r for r in got['results'] if r['edition'] == e]))
        print(line('  datacard pages', [r for r in got['results'] if r['why'] == 'datacard']))
        if a.fresh is not None:
            print(line('  all other pages', [r for r in got['results'] if r['why'] == 'other']))
            for e in CARD:
                for why in ('datacard', 'other'):
                    print(line(f'  {e} {why}', [r for r in got['results'] if (r['edition'], r['why']) == (e, why)]))
        print(line('  pages never used while the tool was tuned', [r for r in got['results'] if (r['file'], r['page']) not in seen]))
        print(f"  lines found but not read: {sum(r['dropped_lines'] for r in got['results'])}, on {sum(r['dropped_lines'] > 0 for r in got['results'])} pages")
        print(f"  {got['a_minute']} pages a minute on the card, {got['with_drawing']} with drawing; {got['memory_gb']} GB of the card's memory", flush=True)
    print('network refused; connections tried after the proof:', tried or 'none')


if __name__ == '__main__':
    main()
