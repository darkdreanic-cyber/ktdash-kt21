"""Cuts a faction's picture for the site out of a picture that pictures.py pulled from a PDF.

    <py> site_picture.py "<pulled png>" --frame x,y,width,height --to "<new jpg>" [--sheet "<scratch png>"]

The frame is in the pulled picture's own pixels, 3:2. The same frame gives the same file, byte for byte (Pillow 13.0.0).
Only for a picture that the owner has picked. Frames in use: ../../README.md, "Operative pictures".
"""
import argparse
import io
import sys
from pathlib import Path

from PIL import Image

SIZE = (900, 600)
GROUND = (32, 32, 32, 255)  # #202020, the ground of a card
MOST = 200_000  # bytes
# Where the site shows it: the card on a phone and on a 3440 screen, then the faction's own page on both
PLACES = [(382, 270), (1139, 270), (390, 192), (1147, 192)]


def cut(picture: Image.Image, frame: tuple[int, ...]) -> Image.Image:
    x, y, w, h = frame
    out = Image.new("RGBA", (w, h), GROUND)
    out.alpha_composite(picture.convert("RGBA").crop((x, y, x + w, y + h)))
    return out.convert("RGB").resize(SIZE, Image.LANCZOS)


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


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("picture", type=Path)
    p.add_argument("--frame", required=True, type=lambda s: tuple(int(n) for n in s.split(",")))
    p.add_argument("--to", required=True, type=Path)
    p.add_argument("--sheet", type=Path)
    a = p.parse_args()
    if len(a.frame) != 4:
        sys.exit("Refused: a frame is four numbers, x,y,width,height")
    x, y, w, h = a.frame
    if a.to.exists():
        sys.exit(f"Refused: {a.to.name} exists. A phone keeps the old picture under an old name: give a new one")
    if abs(w - h * 1.5) > 1:
        sys.exit(f"Refused: the frame is {w}x{h}, not 3:2")
    if w < SIZE[0]:
        sys.exit(f"Refused: the frame is {w} wide, under {SIZE[0]}: it would be enlarged")
    with Image.open(a.picture) as picture:
        if x < 0 or y < 0 or x + w > picture.width or y + h > picture.height:
            sys.exit(f"Refused: the frame reaches outside the picture, which is {picture.width}x{picture.height}")
        site = cut(picture, a.frame)
    data = io.BytesIO()
    site.save(data, "JPEG", quality=90, optimize=True)
    if data.tell() > MOST:
        sys.exit(f"Refused: {data.tell()} bytes, over {MOST}")
    a.to.parent.mkdir(parents=True, exist_ok=True)
    a.to.write_bytes(data.getvalue())
    if a.sheet:
        sheet(site).save(a.sheet)
    print(f"{a.to.name}: {site.width}x{site.height}, {data.tell()} bytes")


if __name__ == "__main__":
    main()
