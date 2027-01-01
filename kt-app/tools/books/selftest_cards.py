"""Self-test of card_picture.py: drawn models with known places, nobody's choice of cases, and one fault for each refusal."""
import contextlib
import hashlib
import io
import os
import random
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = Path(tempfile.mkdtemp(prefix="cards-", dir=os.environ.get("KTDASH_SCRATCH")))
os.environ["KTDASH_BOOKS_PICTURES"] = str(ROOT / "src")
os.environ["KTDASH_PORTRAITS"] = str(ROOT / "site")
sys.path.insert(0, str(HERE))
import card_picture as c  # noqa: E402

(ROOT / "src").mkdir()
(ROOT / "site").mkdir()
bad = 0


def check(name: str, ok: bool, more: object = "") -> None:
    global bad
    bad += not ok
    print("ok   " if ok else "WRONG", name, more if not ok else "")


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def model(seed: int) -> tuple[dict, dict]:
    """A body, a base and a weapon drawn in plain colours; the truth is what was drawn."""
    q = random.Random(seed)
    w, h = q.randint(700, 1300), q.randint(700, 1300)
    im = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(im)
    mid, foot = w // 2 + q.randint(-40, 40), h - q.randint(90, 130)
    top, half = q.randint(20, h // 3), q.randint(60, 150)
    d.ellipse((mid - half - 30, foot - 14, mid + half + 30, foot + 60), fill=(150, 120, 90, 255))
    d.rectangle((mid - half, top + 60, mid + half, foot), fill=(40, 90, 180, 255))
    d.rectangle((mid - 4, top, mid + 4, top + 70), fill=(220, 220, 220, 255))
    reach = q.randint(0, w // 2 - half - 60)
    at = q.randint(top + 80, foot - 60)
    d.rectangle((mid, at, mid + half + reach, at + 9), fill=(230, 200, 60, 255))
    right = max(mid + half + reach, mid + half + 30)
    p = ROOT / "src" / f"m{seed}.png"
    im.save(p)
    r = {"file": f"CARDS/t/m{seed}.jpg", "operative": "X", "team": "T", "edition": "Kill Team 2024", "shows": [{"edition": "kt24", "id": "T/X", "was": None, "wasSha256": None}],
         "number": seed, "book": "B", "page": 1, "source": p.name, "sourceSha256": sha(p), "foot": foot, "seen": None}
    return r, {"top": top, "left": mid - half - 30, "right": right + 1}


said = ""


def run(r: dict, to: Path | None = ROOT / "out") -> int:
    """The exit code; what it said is in `said`."""
    global said
    c.write(ROOT / "t.json", [r])
    with contextlib.redirect_stdout(io.StringIO()) as out:
        code = c.table(ROOT / "t.json", to)
    said = out.getvalue()
    return code


def outline(data: bytes) -> tuple[float, float, float]:
    """A second way to the same numbers: the finished JPEG against the bare ground."""
    a = np.asarray(Image.open(io.BytesIO(data)).convert("RGB")).astype(int)
    h, w = a.shape[:2]
    off = np.abs(a - np.asarray(c.ground(w, h)).astype(int)).max(2) > 24
    ys, xs = np.nonzero(off.sum(1) >= 2)[0], np.nonzero(off.sum(0) >= 2)[0]
    return ys[0] / h * 100, xs[0] / w * 100, (w - 1 - xs[-1]) / w * 100


seeds = [random.SystemRandom().randrange(10**6) for _ in range(40)]
print("seeds", seeds)
worst = 0.0
for s in seeds:
    r, truth = model(s)
    c.write(ROOT / "t.json", [r])
    c.fill(ROOT / "t.json")
    r = c.rows(ROOT / "t.json")[0]
    _, data, m, _ = c.make(r)
    x, y, w, h = r["frame"]
    drawn = ((truth["top"] - y) / h * 100, (truth["left"] - x) / w * 100, (x + w - truth["right"]) / w * 100)
    seen = outline(data)
    worst = max(worst, *(abs(a - b) for a, b in zip(drawn, (m["tip"], m["left"], m["right"]))), *(abs(a - b) for a, b in zip(drawn, seen)))
    check(f"model {s} placed by the table", not c.faults(m), c.faults(m))
check("tip and sides as drawn, by clearness and on the finished picture, within 1 in a hundred", worst <= 1, worst)

r, _ = model(1)
c.write(ROOT / "t.json", [r])
c.fill(ROOT / "t.json")
good = c.rows(ROOT / "t.json")[0]
check("a good row passes", run(good) == 0)
check("and is the same the second time", run(good) == 0)
x, y, w, h = good["frame"]
wide, high = good["size"]
for name, change, why in (
    ("a tip cut off", {"frame": [x, y + round(h * 0.06), w, h]}, "tip at"),
    ("soles above the line", {"foot": good["foot"] - round(h * 0.1)}, "soles at"),
    ("a side cut off", {"frame": [x + round(w * 0.3), y, w, h]}, "side at"),
    ("not in the middle", {"frame": [x + round(w * 0.1), y, w, h]}, "not in the middle"),
    ("an enlarged picture", {"frame": [x, y, 500, round(500 / c.SHAPE)], "size": [600, round(600 / c.SHAPE)]}, "enlarged"),
    ("a file in the wrong shape", {"size": [wide, high + 20]}, "the file is"),
    ("a frame in the wrong shape", {"frame": [x, y, w, h + 20]}, "the frame is"),
    ("a file smaller than can be had", {"size": [300, round(300 / c.SHAPE)]}, "can be had"),
    ("a record without its page", {"page": None}, "lacks page"),
    ("a source with another sha256", {"sourceSha256": "0" * 64}, "the source has another"),
    ("a picture with another sha256", {"sha256": "0" * 64}, "differs: the cut"),
    ("a model small in the frame", {"frame": [x - w // 2, y - round(h * 0.95), w * 2, round(w * 2 / c.SHAPE)], "size": [720, round(720 / c.SHAPE)]}, "high, under 90"),
):
    check(f"refused: {name}", run({**good, **change}) == 1 and why in said, said)
rimless = ROOT / "src" / "rimless.png"
im = Image.open(ROOT / "src" / good["source"])
ImageDraw.Draw(im).rectangle((0, good["foot"] + 3, im.width, im.height), fill=(0, 0, 0, 0))
im.save(rimless)
check("refused: nothing of the base under the soles", run({**good, "source": "rimless.png", "sourceSha256": sha(rimless)}) == 1 and "rim shows" in said, said)
check("refused: onto the site unseen", run(good, None) == 1 and "not seen" in said and not (ROOT / "site" / good["file"]).exists())
check("onto the site once seen", run({**good, "seen": "1 Jan 2027: take new"}, None) == 0 and (ROOT / "site" / good["file"]).exists())
flat = ROOT / "src" / "flat.png"
Image.open(ROOT / "src" / good["source"]).convert("RGB").save(flat)
check("not measured without clearness or mask", run({**good, "source": "flat.png", "sourceSha256": sha(flat)}) == 1 and "not measured" in said, said)
mask = ROOT / "src" / "mask.png"
Image.open(ROOT / "src" / good["source"]).getchannel("A").save(mask)
check("measured with a mask: same picture", run({**good, "source": "flat.png", "sourceSha256": sha(flat), "mask": "mask.png", "maskSha256": sha(mask)}) == 0)
tight = ROOT / "src" / "tight.png"
src = Image.open(ROOT / "src" / good["source"])
src.crop((0, src.getbbox()[1] + 20, src.width, src.height)).save(tight)
check("refused: the source itself is cut at the tip", run({**good, "source": "tight.png", "sourceSha256": sha(tight), "foot": good["foot"] - src.getbbox()[1] - 20}) == 1 and "touches an edge" in said, said)
# The sheets for the owner: no word lies on a picture, a note stands where the row has one, and two choices for one card stand on one image
old = ROOT / "site" / "old.jpg"
Image.new("RGB", (460, 508), (200, 40, 40)).save(old)
shows = [{"edition": "kt24", "id": "T/X", "was": "old.jpg", "wasSha256": None}]
pair = [{**good, "number": 7, "shows": shows, "label": "New, red", "note": "Now: another model"}, {**good, "file": "CARDS/t/second.jpg", "number": 7, "shows": shows, "label": "New, blue"}]
c.write(ROOT / "t.json", [pair[0], {**good, "file": "CARDS/t/x.jpg", "number": 6, "shows": shows}, {**good, "file": "CARDS/t/y.jpg", "number": 6, "shows": shows}, pair[1]])
try:
    c.write(ROOT / "t.json", [{**good, "file": f"CARDS/t/{n}.jpg", "number": n, "shows": shows} for n in (1, 2)] + pair)
    pages = c.pages_of(ROOT / "t.json", None)
    check("two choices for one number stand on one image", [[t.number for t in p] for p in pages] == [[1, 2], [7, 7]], [[t.number for t in p] for p in pages])
    image, places = c.sheet(pages[1])
    check("no word lies on a picture", all(np.array_equal(np.asarray(image.crop(box)), np.asarray(picture)) for box, picture in places) and len(places) == 4, len(places))
    said_words = [w for _, w in c.words_of(pages[1])]
    check("the words: now, the name of each choice, and the note once", said_words.count("Now") == 2 and "New, red" in said_words and "New, blue" in said_words and said_words.count("Now: another model") == 1, said_words)
    under = [box[1] for box, _ in places]
    check("every word stands over its picture", all(any(y + 40 <= u for u in under) for y, _ in ((at[1], w) for at, w in c.words_of(pages[1]))))
    check("no word runs out of the image", all(at[0] + c.wide_of(w) <= 1290 for at, w in c.words_of(pages[1])))
    other = ROOT / "site" / "other.jpg"
    Image.new("RGB", (460, 508), (40, 40, 200)).save(other)
    two = [*shows, {"edition": "kt21", "id": "T/Y", "was": "other.jpg", "wasSha256": None}]
    c.write(ROOT / "t.json", [{**good, "number": 8, "shows": two, "other": {"where": "Kill Team 2021, Another Team", "note": "Now: a third model"}}])
    said_words = [w for _, w in c.words_of(c.pages_of(ROOT / "t.json", None)[0])]
    check("a card that shows another picture today has its team and its own note", "Kill Team 2021, Another Team" in said_words and said_words.count("Now: a third model") == 1, said_words)
except (AttributeError, KeyError) as why:
    check("the sheets with choices and notes", False, why)
(ROOT / "none.json").write_text("[]")
check("an empty table is no pass", c.table(ROOT / "none.json", ROOT / "out") == 1)
print(f"{bad} wrong")
if not bad:
    shutil.rmtree(ROOT)
sys.exit(1 if bad else 0)
