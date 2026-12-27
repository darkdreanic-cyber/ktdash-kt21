"""Cuts a faction's or a kill team's picture for the site out of a picture that pictures.py pulled from a PDF.

    <py> site_picture.py "<pulled png>" --frame x,y,width,height --to "<new jpg>" [--turn 4] [--quality 80..95] [--sheet "<scratch png>"]
    <py> site_picture.py --table site-pictures.json

The frame is in the pulled picture's own pixels, 3:2. --turn straightens a crooked photograph first: degrees clockwise
about its middle, the picture keeps its size, and the frame counts in the turned picture. The same frame gives the same file, byte for byte (Pillow 13.0.0).
A row of the table with "kind": "whole" is a finished picture (a PNG): saved as it is, neither cut nor scaled.
The table makes the pictures that are missing and compares those that are there; any difference ends with 1.
Only for a picture that the owner has picked. Frames in use: site-pictures.json.
"""
import argparse
import hashlib
import io
import json
import os
import sys
from pathlib import Path

from PIL import Image

SIZE = (900, 600)
GROUND = (32, 32, 32, 255)  # #202020, the ground of a card
MOST = 200_000  # bytes
QUALITY = range(80, 96)
TURN = 10  # degrees, either way
# Where the site shows it, always 3:2: the card on a phone, on an upright iPad and on a wide screen, then beside the description
PLACES = [(380, 253), (502, 335), (625, 417), (640, 427)]
PICTURES = Path(os.environ.get("KTDASH_BOOKS_PICTURES", "G:/Claude Code Environment/books-pictures"))
PORTRAITS = Path(__file__).resolve().parents[3] / "img" / "portraits"


class Refused(Exception):
    pass


def cut(picture: Image.Image, frame: tuple[int, ...]) -> Image.Image:
    x, y, w, h = frame
    out = Image.new("RGBA", (w, h), GROUND)
    out.alpha_composite(picture.convert("RGBA").crop((x, y, x + w, y + h)))
    return out.convert("RGB").resize(SIZE, Image.LANCZOS)


def check_quality(quality: int) -> None:
    if quality not in QUALITY:
        raise Refused(f"quality {quality}, not {QUALITY[0]} to {QUALITY[-1]}")


def check(frame: tuple[int, ...], quality: int) -> None:
    check_quality(quality)
    if len(frame) != 4:
        raise Refused("a frame is four numbers, x,y,width,height")
    _, _, w, h = frame
    if abs(w - h * 1.5) > 1:
        raise Refused(f"the frame is {w}x{h}, not 3:2")
    if w < SIZE[0]:
        raise Refused(f"the frame is {w} wide, under {SIZE[0]}: it would be enlarged")


def turned(picture: Image.Image, frame: tuple[int, ...], turn: float) -> Image.Image:
    if not -TURN <= turn <= TURN:
        raise Refused(f"turned by {turn}, over {TURN} degrees")
    x, y, w, h = frame
    full = Image.new("L", picture.size, 255).rotate(-turn, Image.BICUBIC).crop((x, y, x + w, y + h))
    if full.getextrema()[0] < 255:
        raise Refused("the frame reaches into a corner that the turning leaves empty")
    return picture.convert("RGBA").rotate(-turn, Image.BICUBIC)


def make(source: Path, frame: tuple[int, ...], quality: int, turn: float = 0) -> tuple[Image.Image, bytes]:
    """The picture for the site, and the bytes of its file."""
    check(frame, quality)
    x, y, w, h = frame
    with Image.open(source) as picture:
        if x < 0 or y < 0 or x + w > picture.width or y + h > picture.height:
            raise Refused(f"the frame reaches outside the picture, which is {picture.width}x{picture.height}")
        site = cut(turned(picture, frame, turn) if turn else picture, frame)
    return site, jpeg(site, quality)


def jpeg(site: Image.Image, quality: int) -> bytes:
    data = io.BytesIO()
    site.save(data, "JPEG", quality=quality, optimize=True)
    if data.tell() > MOST:
        raise Refused(f"{data.tell()} bytes, over {MOST}")
    return data.getvalue()


def whole(source: Path, quality: int) -> bytes:
    """A finished picture as the bytes of its file: the same points, no notes."""
    check_quality(quality)
    with Image.open(source) as picture:
        if picture.format != "PNG" or picture.mode != "RGB":
            raise Refused(f"a finished picture is a PNG in RGB without a clear ground, not {picture.format} in {picture.mode}")
        return jpeg(Image.frombytes("RGB", picture.size, picture.tobytes()), quality)


def cover(site: Image.Image, w: int, h: int) -> Image.Image:
    """As the site draws it: filling the box, from the top centre."""
    k = max(w / site.width, h / site.height)
    big = site.resize((round(site.width * k), round(site.height * k)), Image.LANCZOS)
    left = (big.width - w) // 2
    return big.crop((left, 0, left + w, h))


def sheet(site: Image.Image) -> Image.Image:
    gap = 10
    out = Image.new("RGB", (max(w for w, _ in PLACES) + 2 * gap, sum(h + gap for _, h in PLACES) + gap), "white")
    y = gap
    for w, h in PLACES:
        out.paste(cover(site, w, h), (gap, y))
        y += h + gap
    return out


def inside(root: Path, name: str) -> Path:
    path = (root / name).resolve()
    if not path.is_relative_to(root.resolve()):
        raise Refused(f"{name} lies outside {root.name}")
    return path


def row(r: dict) -> str:
    """'written' or 'same'; everything else is Refused."""
    source, to = inside(PICTURES, r["source"]), inside(PORTRAITS, r["file"])
    if not source.is_file():
        raise Refused(f"the source is missing: {r['source']}")
    if hashlib.sha256(source.read_bytes()).hexdigest() != r["sourceSha256"]:
        raise Refused(f"the source has another sha256: {r['source']}")
    if "kind" not in r:
        _, data = make(source, tuple(r["frame"]), r["quality"], r.get("turn", 0))
    elif r["kind"] != "whole":
        raise Refused(f"no such kind of row: {r['kind']}")
    elif "frame" in r or "turn" in r:
        raise Refused("a whole picture has no frame and no turn")
    else:
        data = whole(source, r["quality"])
    sha = hashlib.sha256(data).hexdigest()
    if sha != r["sha256"]:
        raise Refused(f"differs: the cut has sha256 {sha}, the table says {r['sha256']}")
    if to.exists():
        if to.read_bytes() != data:
            raise Refused("differs: the file on the site is not the cut")
        return "same"
    to.parent.mkdir(parents=True, exist_ok=True)
    to.write_bytes(data)
    return "written"


def table(path: Path) -> int:
    count = {"same": 0, "written": 0, "wrong": 0}
    for r in json.loads(path.read_text(encoding="utf8")):
        try:
            said = row(r)
            count[said] += 1
        except Refused as why:
            said = f"WRONG, {why}"
            count["wrong"] += 1
        print(f"{r['file']}: {said}")
    print(f"{sum(count.values())} rows: {count['same']} same, {count['written']} written, {count['wrong']} wrong")
    return 1 if count["wrong"] or not sum(count.values()) else 0


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("picture", type=Path, nargs="?")
    p.add_argument("--frame", type=lambda s: tuple(int(n) for n in s.split(",")))
    p.add_argument("--turn", type=float)
    p.add_argument("--to", type=Path)
    p.add_argument("--quality", type=int)
    p.add_argument("--sheet", type=Path)
    p.add_argument("--table", type=Path)
    a = p.parse_args()
    if a.table:
        if a.picture or a.frame or a.to or a.sheet or a.quality is not None or a.turn is not None:
            p.error("--table stands alone: its rows say the rest")
        sys.exit(table(a.table))
    if not (a.picture and a.frame and a.to):
        p.error("a picture, --frame and --to are needed, or --table")
    try:
        quality = 90 if a.quality is None else a.quality
        check(a.frame, quality)
        if a.to.exists():
            raise Refused(f"{a.to.name} exists. A phone keeps the old picture under an old name: give a new one")
        site, data = make(a.picture, a.frame, quality, a.turn or 0)
    except Refused as why:
        sys.exit(f"Refused: {why}")
    a.to.parent.mkdir(parents=True, exist_ok=True)
    a.to.write_bytes(data)
    if a.sheet:
        sheet(site).save(a.sheet)
    print(f"{a.to.name}: {site.width}x{site.height}, {len(data)} bytes")


if __name__ == "__main__":
    main()
