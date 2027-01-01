"""An operative's picture for the card, by the standard of 31 December 2026 (DECISIONS M370): the whole model, a little of its base.

    <py> card_picture.py --fill card-pictures.json --to "<scratch folder>"     new rows: places the model, writes frame, size and sha256
    <py> card_picture.py --table card-pictures.json [--to "<folder>"]          makes the missing files, compares and measures every one
    <py> card_picture.py --sheets card-pictures.json --to "<folder>" [--also also.json]   old beside new, three to an image, for the owner's phone

Measured, by the clearness (alpha) of the cut-out or its mask: tip, sides, model height, whether the base's lower rim is out of sight.
NOT measured: where the soles are. That is the mark `foot`, set by eye on the source, and everything below rests on it. Nor whether the
cut-out itself lost a tip, nor whether it is the right model. Without --to the files go to img/portraits, and only rows that were seen.
"""
import argparse
import hashlib
import io
import itertools
import json
import os
import sys
from collections.abc import Callable
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SHAPE = 152 / 140  # the card's window: .opcard .kt-portrait in kt-app/src/card.css
TIP, FOOT, SIDE = 0.03, 0.95, 0.04  # aims, parts of the window
WIDEST, WANTED = 720, 600  # pixels
MOST = 130_000  # bytes
QUALITY = 90
SEEN = 128  # clearness from which a point belongs to the model
PICTURES = Path(os.environ.get("KTDASH_BOOKS_PICTURES", "G:/Claude Code Environment/books-pictures"))
SITE = Path(os.environ.get("KTDASH_PORTRAITS", Path(__file__).resolve().parents[3] / "img" / "portraits"))
NEEDS = ("file", "operative", "team", "edition", "shows", "number", "book", "page", "source", "sourceSha256", "foot", "frame", "size", "sha256", "seen")


class Refused(Exception):
    pass


def ground(w: int, h: int) -> Image.Image:
    """The ground of the Kasrkin pictures (460x508), as their window shows it. Fitted to them: about 2 of 255 off."""
    full = round(w * 508 / 460)
    y, x = np.mgrid[0:h, 0:w]
    r = np.hypot((x + 0.5) / w * 2 - 1, (y + 0.5) / full * 2 - 0.9)
    a = np.clip(93 - 58.3 * r, 23, None)[..., None]
    return Image.fromarray((a - np.array([0, 1, 3]) * np.clip((a - 23) / 8, 0, 1)).round().astype(np.uint8))


def joined(seen: np.ndarray) -> tuple[np.ndarray, int]:
    """Without loose specks: pieces under a hundredth of the largest, found on a grid of 4. And how many were left out."""
    h, w = seen.shape
    small = np.pad(seen, ((0, -h % 4), (0, -w % 4))).reshape(-(-h // 4), 4, -(-w // 4), 4).any((1, 3))
    piece, sizes = np.zeros(small.shape, int), [0]
    for start in zip(*np.nonzero(small)):
        if piece[start]:
            continue
        n, todo, count = len(sizes), [start], 0
        piece[start] = n
        while todo:
            a, b = todo.pop()
            count += 1
            for u in range(max(a - 1, 0), min(a + 2, small.shape[0])):
                for v in range(max(b - 1, 0), min(b + 2, small.shape[1])):
                    if small[u, v] and not piece[u, v]:
                        piece[u, v] = n
                        todo.append((u, v))
        sizes.append(count)
    if len(sizes) == 1:
        raise Refused("nothing in the cut-out")
    keep = np.array(sizes) >= max(sizes) * 0.01
    keep[0] = False
    return seen & keep[piece].repeat(4, 0).repeat(4, 1)[:h, :w], int((~keep).sum()) - 1


def spread(seen: np.ndarray, axis: int) -> tuple[int, int]:
    at = np.nonzero(seen.sum(axis) >= 2)[0]
    if not len(at):
        raise Refused("nothing of the model in the frame")
    return int(at[0]), int(at[-1]) + 1


def load(r: dict) -> tuple[Image.Image, np.ndarray, int]:
    """The cut-out with its clearness, which points are model and base, and the specks left out.

    No measure here sees paint that was cut away with a white page: white armour, badges, scrolls and hems at the edge.
    Lay every cut-out from a white ground beside its source at three times the size, all the way round."""
    for name in ("source", "mask") if "mask" in r else ("source",):
        path = PICTURES / r[name]
        if not path.is_file():
            raise Refused(f"the {name} is missing: {r[name]}")
        if hashlib.sha256(path.read_bytes()).hexdigest() != r[f"{name}Sha256"]:
            raise Refused(f"the {name} has another sha256: {r[name]}")
    picture = Image.open(PICTURES / r["source"])
    if "mask" in r:
        mask = Image.open(PICTURES / r["mask"]).convert("L")
        if mask.size != picture.size:
            raise Refused("the mask has another size than the source")
        picture = picture.convert("RGBA")
        picture.putalpha(mask)
    elif picture.mode != "RGBA" or picture.getchannel("A").getextrema()[0] > 0:
        raise Refused("not measured: the source has no clear ground and the row no mask")
    seen, specks = joined(np.asarray(picture)[..., 3] >= SEEN)
    top, bottom = spread(seen, 1)
    left, right = spread(seen, 0)
    if top == 0 or left == 0 or right == seen.shape[1]:
        raise Refused("the model touches an edge of its source: a tip may be missing there")
    if not top < r["foot"] < bottom:
        raise Refused(f"the mark {r['foot']} is not on the model, which goes from {top} to {bottom}")
    return picture, seen, specks


def place(seen: np.ndarray, foot: int) -> list[int]:
    """Soles at 95 of 100; at 96 or 97 where the base is so shallow that its lower rim would show."""
    top, bottom = spread(seen, 1)
    for at in (FOOT, FOOT + 0.01, FOOT + 0.02):
        high = (foot - top) / (at - TIP)
        for _ in range(9):  # what shows of the base can be the widest part, and how much shows hangs on the height
            left, right = spread(seen[: round(foot + (1 - at) * high)], 0)
            high = max((foot - top) / (at - TIP), (right - left) / (1 - 2 * SIDE) / SHAPE)
        w = round(high * SHAPE)
        h = round(w / SHAPE)
        frame = [round((left + right) / 2 - w / 2), round(foot - at * h), w, h]
        if bottom > frame[1] + h:
            break
    return frame


def measure(seen: np.ndarray, foot: int, frame: list[int]) -> dict:
    """Parts of the window in hundredths."""
    x, y, w, h = frame
    top, bottom = spread(seen, 1)
    left, right = spread(seen[: max(y + h, 0)], 0)
    return {"tip": (top - y) / h * 100, "left": (left - x) / w * 100, "right": (x + w - right) / w * 100, "foot": (foot - y) / h * 100,
            "model": (foot - top) / h * 100, "rim": bottom > y + h}


def faults(m: dict) -> list[str]:
    wide = min(m["left"], m["right"]) <= 5  # a long weapon or a wide model sets the size
    said = []
    if m["tip"] < 2:
        said.append(f"tip at {m['tip']:.1f}, under 2")
    if m["tip"] > 6 and not wide:
        said.append(f"tip at {m['tip']:.1f}, over 6, and no width that asks for it")
    if min(m["left"], m["right"]) < 3:
        said.append(f"side at {min(m['left'], m['right']):.1f}, under 3")
    if abs(m["left"] - m["right"]) > 2:
        said.append(f"not in the middle: {m['left']:.1f} and {m['right']:.1f}")
    if not 93 <= m["foot"] <= 97:
        said.append(f"soles at {m['foot']:.1f}, not 93 to 97")
    if m["model"] < 90 and not wide:
        said.append(f"model {m['model']:.1f} high, under 90")
    if not m["rim"]:
        said.append("the base's lower rim shows")
    return said


def make(r: dict) -> tuple[Image.Image, bytes, dict, int]:
    picture, seen, specks = load(r)
    x, y, w, h = r["frame"]
    if h != round(w / SHAPE):
        raise Refused(f"the frame is {w}x{h}, not the card's shape")
    wide, high = r["size"]
    if high != round(wide / SHAPE):
        raise Refused(f"the file is {wide}x{high}, not the card's shape")
    if wide > w:
        raise Refused(f"{wide} wide from {w}: enlarged")
    if wide > WIDEST or wide < min(w, WANTED):
        raise Refused(f"{wide} wide, where {min(w, WIDEST)} can be had")
    m = measure(seen, r["foot"], r["frame"])
    bad = faults(m)
    if bad:
        raise Refused("; ".join(bad))
    out = ground(w, h).convert("RGBA")
    layer = Image.new("RGBA", (w, h))
    layer.paste(picture, (-x, -y))
    out.alpha_composite(layer)
    site = out.convert("RGB")
    if wide < w:
        site = site.resize((wide, high), Image.LANCZOS)
    data = io.BytesIO()
    site.save(data, "JPEG", quality=QUALITY, optimize=True)
    if data.tell() > MOST:
        raise Refused(f"{data.tell()} bytes, over {MOST}")
    return site, data.getvalue(), m, specks


def rows(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf8"))


def write(path: Path, all_rows: list[dict]) -> None:
    path.write_text("[\n" + ",\n".join(" " + json.dumps(r, ensure_ascii=False) for r in all_rows) + "\n]\n", encoding="utf8", newline="\n")


def fill(path: Path) -> None:
    """For rows without a frame. One that was seen is never touched."""
    all_rows = rows(path)
    for r in all_rows:
        if r.get("seen") or r.get("frame"):
            continue
        try:
            _, seen, _ = load(r)
            r["frame"] = place(seen, r["foot"])
            wide = min(r["frame"][2], WIDEST)
            r["size"] = [wide, round(wide / SHAPE)]
            r["sha256"] = hashlib.sha256(make(r)[1]).hexdigest()
        except Refused as why:
            raise Refused(f"{r['file']}: {why}") from None
    write(path, all_rows)


def table(path: Path, to: Path | None) -> int:
    count = {"same": 0, "written": 0, "wrong": 0}
    soft = 0
    for r in rows(path):
        try:
            lacks = [k for k in NEEDS if k not in r or (k != "seen" and r[k] in (None, "", []))]
            if lacks:
                raise Refused(f"the record lacks {', '.join(lacks)}")
            if to is None and not r["seen"]:
                raise Refused("the owner has not seen it: it does not go onto the site")
            site, data, m, specks = make(r)
            sha = hashlib.sha256(data).hexdigest()
            if sha != r["sha256"]:
                raise Refused(f"differs: the cut has sha256 {sha}")
            goal = ((to or SITE) / r["file"]).resolve()
            if not goal.is_relative_to((to or SITE).resolve()):
                raise Refused("the file lies outside its folder")
            said = "same"
            if not goal.exists():
                goal.parent.mkdir(parents=True, exist_ok=True)
                goal.write_bytes(data)
                said = "written"
            elif goal.read_bytes() != data:
                raise Refused("differs: the file there is not the cut")
            count[said] += 1
            soft += site.width < 456
            note = (", SOFT on an iPhone" if site.width < 456 else "") + (f", {specks} specks left out of the measuring: look" if specks else "")
            said += f", {site.width}x{site.height}, {len(data)} bytes; tip {m['tip']:.1f}, sides {m['left']:.1f} and {m['right']:.1f}, model {m['model']:.1f}; soles {m['foot']:.1f} by the mark{note}"
        except Refused as why:
            said = f"WRONG, {why}"
            count["wrong"] += 1
        print(f"{r.get('file')}: {said}")
    n = sum(count.values())
    print(f"{n} rows: {count['same']} same, {count['written']} written, {count['wrong']} wrong, {soft} under 456 wide. Measured by clearness; the soles are marks by eye.")
    return 1 if count["wrong"] or not n else 0


def card(picture: Image.Image, wide: int) -> Image.Image:
    """As the card draws it: filled from the top, in the middle."""
    w, h = picture.size
    high = min(h, w / SHAPE)
    left = max((w - high * SHAPE) / 2, 0)
    return picture.convert("RGB").resize((wide, round(wide / SHAPE)), Image.LANCZOS, (left, 0, w - left, high))


class Pair(NamedTuple):
    """Today's picture and the new one, with the words over them."""
    number: int
    name: str
    where: str
    note: str
    label: str
    was: str
    new: Callable[[], Image.Image]


WIDE, HIGH = 625, round(625 / SHAPE)  # of a picture on a sheet
LEFT, RIGHT = 13, 652
WORDS = {"name": ("arialbd", 46), "where": ("arial", 44), "note": ("arial", 44), "label": ("arialbd", 42)}


def letters(kind: str) -> ImageFont.FreeTypeFont:
    name, size = WORDS[kind]
    return ImageFont.truetype(f"C:/Windows/Fonts/{name}.ttf", size)


def pages_of(path: Path, also: Path | None, each: int = 3) -> list[list[Pair]]:
    """`also`: cards that take a picture the site has. Rows with one number are choices for one card: `label` names each. `note` says what today's picture or the choices show; `other` has both lines for the pair with another picture of today."""
    todo = []
    for r in rows(path):
        if r.get("seen"):
            continue
        for i, was in enumerate(dict.fromkeys(x["was"] for x in r["shows"])):  # cards that show another picture today stand beside the new one too
            years = sorted({"20" + x["edition"][2:] for x in r["shows"] if x["was"] == was})
            other = r.get("other", {})
            where = f"{r['edition']}, {r['team']}" if i == 0 else other.get("where", f"The same operative in Kill Team {' and '.join(years)}")
            todo.append(Pair(r["number"], f"{r['number']}{'bcdefg'[i - 1] if i else ''}   {r['operative']}", where, (other if i else r).get("note", ""), r.get("label", "New"), was, lambda r=r: make(r)[0]))
    todo += [Pair(r["number"], f"{r['number']}   {r['operative']}", f"{r['edition']}, {r['team']}", r.get("note", ""), r.get("label", "New"), r["was"], lambda r=r: Image.open(SITE / r["now"])) for r in (rows(also) if also else [])]
    pages = [[]]
    for _, group in itertools.groupby(sorted(todo, key=lambda t: t.number), key=lambda t: t.number):  # the pairs of one number stand on one image
        group = list(group)
        if len(pages[-1]) + len(group) > each and pages[-1]:
            pages.append([])
        pages[-1] += group
    return pages


def tops(part: list[Pair]) -> list[int]:
    """Where each pair begins, and last the height of the image. A note takes a line more."""
    at = [0]
    for t in part:
        at.append(at[-1] + 176 + (54 if t.note else 0) + HIGH + 24)
    return at


def placed_words(part: list[Pair]) -> list[tuple[tuple[int, int], str, str]]:
    out = []
    for y, t in zip(tops(part), part):
        out += [((16, y + 10), t.name, "name"), ((16, y + 66), t.where, "where")]
        if t.note:
            out.append(((16, y + 120), t.note, "note"))
            y += 54
        out += [((LEFT + 3, y + 122), "Now", "label"), ((RIGHT + 3, y + 122), t.label, "label")]
    return out


def words_of(part: list[Pair]) -> list[tuple[tuple[int, int], str]]:
    return [(at, words) for at, words, _ in placed_words(part)]


def wide_of(words: str) -> int:
    """As wide as it can come: in the largest letters of the sheet."""
    return round(letters("name").getlength(words))


def sheet(part: list[Pair]) -> tuple[Image.Image, list[tuple[tuple[int, int, int, int], Image.Image]]]:
    """1290 wide, an iPhone's own points: nothing has to be enlarged to be judged. The image, and where each picture lies on it."""
    at = tops(part)
    out = Image.new("RGB", (1290, at[-1]), (22, 22, 24))
    draw = ImageDraw.Draw(out)
    for where, words, kind in placed_words(part):
        draw.text(where, words, font=letters(kind), fill="white" if kind in ("name", "label") else (225, 225, 225))
    places = []
    for y, t in zip(at, part):
        y += 176 + (54 if t.note else 0)
        for x, picture in ((LEFT, card(Image.open(SITE / t.was), WIDE)), (RIGHT, card(t.new(), WIDE))):
            out.paste(picture, (x, y))
            places.append(((x, y, x + WIDE, y + HIGH), picture))
    return out, places


def sheets(path: Path, to: Path, also: Path | None) -> None:
    to.mkdir(parents=True, exist_ok=True)
    for s, part in enumerate(pages_of(path, also), 1):
        out, _ = sheet(part)
        name = f"for-lawrence-{s:02d}-numbers-{part[0].number}-to-{part[-1].number}.jpg"
        out.save(to / name, quality=88)
        print(name, out.size, (to / name).stat().st_size)


def main() -> None:
    p = argparse.ArgumentParser()
    for name in ("--fill", "--table", "--sheets", "--to", "--also"):
        p.add_argument(name, type=Path)
    a = p.parse_args()
    if sum(x is not None for x in (a.fill, a.table, a.sheets)) != 1:
        p.error("one of --fill, --table, --sheets")
    if a.table:
        sys.exit(table(a.table, a.to))
    try:
        if a.fill:
            fill(a.fill)
        elif a.to:
            sheets(a.sheets, a.to, a.also)
        else:
            p.error("--sheets needs --to")
    except Refused as why:
        sys.exit(f"Refused: {why}")


if __name__ == "__main__":
    main()
