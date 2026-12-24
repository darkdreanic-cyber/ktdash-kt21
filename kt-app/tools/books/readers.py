"""The readers (GPU OCR engines) behind one call: pages as pictures in, segments [x0, y0, x1, y1, text, confidence] out.
After a call, `reader.dropped` has the boxes of the lines on each page that were found but could not be read.

Each reader finds the lines (or words) of a page, then reads all of them from several pages in one go. Model files are
opened from books-env/models only; a missing file is an error, never a download.
"""
import logging
import time

import numpy as np

from common import ENV

MODELS = ENV / 'models'


def safe(file):
    """PaddleOCR's files are in PyTorch's old pickle format, which its safe loader refuses. Rather than switch the
    safety off, open each once with an unpickler that knows tensors and nothing else, and keep it in the new format."""
    import pickle
    import types

    import torch
    if not file.exists():
        raise SystemExit(f'model file missing: {file}')
    new = file.parent / 'safe' / file.name
    if new.exists():
        return new
    allowed = {('collections', 'OrderedDict'), ('torch._utils', '_rebuild_tensor_v2'), ('torch', 'FloatStorage'), ('torch', 'LongStorage')}

    class Unpickler(pickle.Unpickler):
        def find_class(self, module, name):
            if (module, name) not in allowed:
                raise pickle.UnpicklingError(f'{file.name} asks for {module}.{name}: refused')
            return super().find_class(module, name)

    only_tensors = types.SimpleNamespace(Unpickler=Unpickler, load=lambda f, **kw: Unpickler(f, **kw).load(), __name__='only_tensors')
    weights = torch.load(file, map_location='cpu', weights_only=False, pickle_module=only_tensors)
    new.parent.mkdir(exist_ok=True)
    part = new.with_suffix('.part')
    torch.save(weights, part)
    part.replace(new)
    return new


def grow(img: np.ndarray, x0: int, y0: int, x1: int, y1: int) -> tuple[int, int, int, int]:
    """The box made as large as the signs it touches, and a sign right beside them (the \" of 6\")."""
    import cv2
    high = y1 - y0
    far = int(2.2 * high)
    left, top = max(x0 - far, 0), max(y0 - far, 0)
    view = cv2.cvtColor(img[top:y1 + far, left:x1 + far], cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(view, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if ink.mean() > 127:  # the paper is the larger part, whichever of the two is dark
        ink = 255 - ink
    h, w = ink.shape
    _, _, stats, _ = cv2.connectedComponentsWithStats(ink)
    # A part that runs out of the view is a frame or a picture, not a sign
    parts = [(x + left, y + top, x + pw + left, y + ph + top) for x, y, pw, ph, area in stats[1:] if area > 8 and x > 0 and y > 0 and x + pw < w and y + ph < h and ph < 3.2 * high and pw < 3.2 * high]
    touched = [p for p in parts if p[0] < x1 and p[2] > x0 and p[1] < y1 and p[3] > y0]
    if not touched:
        return x0, y0, x1, y1
    box = [min(p[0] for p in touched), min(p[1] for p in touched), max(p[2] for p in touched), max(p[3] for p in touched)]
    for p in sorted(parts):
        if 0 <= p[0] - box[2] < 0.25 * (box[3] - box[1]) and p[1] >= box[1] - 0.15 * high and p[3] <= box[3] + 0.15 * high and p[3] - p[1] > 0.15 * high:
            box[2] = p[2]
    return min(x0, box[0]), min(y0, box[1]), max(x1, box[2]), max(y1, box[3])


def sides(quad: np.ndarray) -> tuple[float, float]:
    """Width and height of a box as it lies, slanted or not."""
    tl, tr, br, bl = quad.astype(float)
    return max(np.hypot(*(tr - tl)), np.hypot(*(br - bl))), max(np.hypot(*(bl - tl)), np.hypot(*(br - tr)))


def straight(img: np.ndarray, quad: np.ndarray) -> np.ndarray:
    """A slanted line cut along its four corner points and laid level."""
    import cv2
    w, h = (max(int(round(v)), 4) for v in sides(quad))
    to = np.array([[0, 0], [w, 0], [w, h], [0, h]], dtype=np.float32)
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(quad.astype(np.float32), to), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


class Rapid:
    """PaddleOCR's models, run by RapidOCR on PyTorch."""

    def __init__(self, version: str = 'v6', side: int = 2560, half: bool = True, margin: float = 0.3, weak: float = 0.2, floor: float = 0.5):
        import torch
        from rapidocr import EngineType, LangDet, LangRec, ModelType, OCRVersion, RapidOCR
        logging.getLogger('RapidOCR').setLevel(logging.WARNING)
        folder = MODELS / 'rapid'
        v6 = version == 'v6'
        det, rec, keys = ('PP-OCRv6_det_medium.pth', 'PP-OCRv6_rec_medium.pth', 'ppocrv6_dict.txt') if v6 else ('ch_PP-OCRv5_det_server.pth', 'ch_PP-OCRv5_rec_server.pth', 'ppocrv5_dict.txt')
        if not (folder / keys).exists():
            raise SystemExit(f'model file missing: {folder / keys}')
        ver, size = (OCRVersion.PPOCRV6, ModelType.MEDIUM) if v6 else (OCRVersion.PPOCRV5, ModelType.SERVER)
        engine = RapidOCR(params={
            'Global.log_level': 'warning', 'Global.model_root_dir': str(folder), 'Global.use_cls': False,
            'EngineConfig.torch.use_cuda': True,
            'Det.engine_type': EngineType.TORCH, 'Det.ocr_version': ver, 'Det.model_type': size, 'Det.model_path': str(safe(folder / det)),
            'Det.limit_type': 'max', 'Det.limit_side_len': side, 'Det.max_candidates': 3000, 'Det.thresh': weak, 'Det.box_thresh': weak,
            'Rec.engine_type': EngineType.TORCH, 'Rec.ocr_version': ver, 'Rec.model_type': size, 'Rec.model_path': str(safe(folder / rec)),
            'Rec.rec_keys_path': str(folder / keys), 'Rec.rec_batch_num': 64,
        })
        self.det, self.rec = engine._load_det_model(), engine._load_rec_model()
        self.torch, self.half, self.margin, self.floor = torch, half, margin, floor
        self.dropped: list[list] = []
        self._english()
        self.name = f'rapidocr {version} {side}'

    def _english(self) -> None:
        """The model knows 18,000 characters, most of them Chinese, and takes a lone 1 for one of those. These books are
        in English: it may answer with Latin letters, digits, signs and the shapes of the Kill Team 2021 gauges only."""
        import unicodedata
        torch, session = self.torch, self.rec.session
        def wanted(ch: str) -> bool:
            return len(ch) != 1 or ch in ' ●○■□▲△◆◇★☆⬟•™→←↑↓≤≥' or (ord(ch) < 0x250 and unicodedata.category(ch)[0] in 'LNPS') or 0x2010 <= ord(ch) <= 0x2044
        letters = self.rec.postprocess_op.character
        barred = torch.tensor([i for i, ch in enumerate(letters) if i and not wanted(ch)], device='cuda')

        def infer_argmax(img):
            with torch.no_grad():
                out = session.predictor(torch.from_numpy(img).to(session.device)).float()
                out.index_fill_(-1, barred, float('-inf'))
                prob, idx = out.max(dim=-1)
                return idx.cpu().numpy(), prob.cpu().numpy()
        session.infer_argmax = infer_argmax

    def read(self, pages: list[np.ndarray]) -> list[list]:
        from rapidocr.ch_ppocr_rec import TextRecInput
        crops, where, out = [], [], [[] for _ in pages]
        self.dropped = [[] for _ in pages]
        wide = []  # lines, not signs: at least five times as wide as they are high
        with self.torch.autocast('cuda', dtype=self.torch.float16, enabled=self.half):
            for n, img in enumerate(pages):
                found = self.det(img)
                for box in (found.boxes if found.boxes is not None else []):
                    x0, y0 = np.floor(box.min(axis=0)).astype(int)
                    x1, y1 = np.ceil(box.max(axis=0)).astype(int)
                    if min(x1 - x0, y1 - y0) < 4:
                        continue
                    # A long line must not get a margin: its letters would become smaller for the reader, and thin ones
                    # are lost. A short box is found too small: half a 6 reads as 0, and the last sign of 6" is left out
                    whole = None
                    key = (int(x0), int(y0), int(x1), int(y1))
                    across, high = sides(box)
                    if across > 5 * high:
                        wide.append((n, key))
                    ways = [img[max(y0, 0):y1, max(x0, 0):x1]]
                    if x1 - x0 < 2.2 * (y1 - y0):
                        m = int(self.margin * min(y1 - y0, x1 - x0)) + 1
                        ways.append(img[max(y0 - m, 0):y1 + m, max(x0 - m, 0):x1 + m])
                        whole = (int(x0), int(y0), int(x1), int(y1))
                        for _ in range(3):  # a small part of a large sign grows in steps
                            before, whole = whole, tuple(int(v) for v in grow(img, *whole))
                            if whole == before:
                                break
                        u0, v0, u1, v1 = whole
                        m = int(self.margin * min(v1 - v0, u1 - u0)) + 1
                        ways.append(img[max(v0 - m, 0):v1 + m, max(u0 - m, 0):u1 + m])
                    if y1 - y0 > 1.2 * (x1 - x0):
                        # A title that runs up or down the page
                        ways += [np.rot90(ways[0]).copy(), np.rot90(ways[0], 3).copy()]
                    for i, way in enumerate(ways):
                        crops.append(way)
                        where.append((n, key, whole, whole is not None and i == 2, i >= (3 if whole else 1)))
                    # The upright box round a slanted line holds parts of its neighbours: it is cut along its corners too
                    if across > 2.2 * high and max(abs(box[1][1] - box[0][1]), abs(box[2][1] - box[3][1])) > 0.15 * high:
                        crops.append(straight(img, box))
                        where.append((n, key, whole, False, False))
            if crops:
                got = self.rec(TextRecInput(img=crops))
                best: dict = {}
                said: dict = {}
                for (n, box, whole, is_whole, turned), text, score in zip(where, got.txts, got.scores):
                    text, score = text.strip(), float(score)
                    if turned and len(text) < 3:
                        continue  # a lone sign is never printed sideways: this is a pictogram
                    if whole and not turned and score >= 0.8:
                        said.setdefault((n, box), set()).add(text)
                    # The whole sign, surely read, goes before a cut one: half a 6 is a very sure 0. And 6" goes before 6:
                    # the reader drops a small sign more often than it invents one
                    rank = score + (1 if is_whole and score >= 0.85 else 0) + (len(text) if whole and score >= 0.85 else 0)
                    # Below the floor it is a pictogram or a stain, not text
                    if text and score >= self.floor and rank > best.get((n, box), (0,))[0]:
                        best[n, box] = (rank, text, score, whole if is_whole else box)
                for n, key in wide:
                    if (n, key) not in best:
                        self.dropped[n].append(list(key))
                for (n, cut), (rank, text, score, box) in best.items():
                    if not (box != cut and rank > 1) and len(said.get((n, cut), ())) > 1:
                        score = min(score, 0.5)  # its readings disagree: for low-confidence.tsv
                    # Two parts of one sign, each made whole, are one sign
                    if not any(s[4] == text and min(s[2], box[2]) - max(s[0], box[0]) > 0.6 * (box[2] - box[0]) and min(s[3], box[3]) - max(s[1], box[1]) > 0.6 * (box[3] - box[1]) for s in out[n]):
                        out[n].append([*box, text, round(score, 3)])
        return out


class Doctr:
    """Mindee's docTR. It reads word by word; `common.rows` puts the words of a line together."""

    def __init__(self, reco: str = 'parseq', side: int = 2048, half: bool = True):
        import torch
        from doctr.models import detection, ocr_predictor, recognition
        folder = MODELS / 'doctr'
        det = detection.fast_base(pretrained=False, pretrained_backbone=False)
        det.from_pretrained(str(folder / 'fast_base-688a8b34.pt'))
        rec = getattr(recognition, reco)(pretrained=False, pretrained_backbone=False)
        rec.from_pretrained(str(next(folder.glob(f'{reco}-*.pt'))))
        self.p = ocr_predictor(det_arch=det, reco_arch=rec, pretrained=False, pretrained_backbone=False, det_bs=1, reco_bs=512, resolve_blocks=False, resolve_lines=False).cuda()
        self.p.det_predictor.pre_processor.resize.size = (side, side)
        self.torch, self.half = torch, half
        self.dropped: list[list] = []  # it does not say what it could not read
        self.name = f'doctr {reco} {side}'

    def read(self, pages: list[np.ndarray]) -> list[list]:
        with self.torch.autocast('cuda', dtype=self.torch.float16, enabled=self.half):
            doc = self.p([p[:, :, ::-1].copy() for p in pages])
        out = []
        self.dropped = [[] for _ in pages]
        for page, img in zip(doc.pages, pages):
            h, w = img.shape[:2]
            out.append([[int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h), word.value, round(float(word.confidence), 3)]
                        for block in page.blocks for line in block.lines for word in line.words for (x0, y0), (x1, y1) in [word.geometry]])
        return out


READERS = {
    'rapid-v6': lambda: Rapid('v6'),
    'rapid-v5': lambda: Rapid('v5', half=False),
    'doctr-parseq': lambda: Doctr('parseq'),
    'doctr-vitstr': lambda: Doctr('vitstr_base'),
}


def shrunk(page) -> float:
    """1, or less for a page larger than A3: that is drawn below 300 dpi, to fit the card's memory."""
    from common import SCALE
    return min(1.0, 5000 / max(page.get_size()) / SCALE)


def draw(page) -> np.ndarray:
    """A pdfium page as a picture (BGR), at 300 dpi if it fits."""
    from common import SCALE
    return page.render(scale=SCALE * shrunk(page)).to_numpy()[:, :, :3].copy()


def full_size(boxes: list, scale: float) -> list:
    """Places on a page that was drawn smaller, as they are at 300 dpi."""
    return boxes if scale == 1 else [[*(round(v / scale) for v in b[:4]), *b[4:]] for b in boxes]


class Clock:
    def __init__(self):
        self.seconds, self.pages = 0.0, 0

    def read(self, reader, pages):
        start = time.perf_counter()
        out = reader.read(pages)
        self.seconds += time.perf_counter() - start
        self.pages += len(pages)
        return out


def _render(job):
    """In the drawing process: one page of one file as a picture; None when it cannot be drawn. `worn` makes it look scanned."""
    import cv2
    import pypdfium2 as pdfium
    file, n, worn = job
    if _open.get('file') != file:
        if _open.get('pdf'):
            _open['pdf'].close()
        _open.update(file=file, pdf=pdfium.PdfDocument(file))
    try:
        page = _open['pdf'][n - 1]
        img = draw(page)
        page.close()
    except Exception:
        return None
    if worn:
        h, w = img.shape[:2]
        turn = cv2.getRotationMatrix2D((w / 2, h / 2), 0.4, 1)
        img = cv2.warpAffine(img, turn, (w, h), borderMode=cv2.BORDER_REPLICATE)
        img = cv2.resize(cv2.resize(img, (w // 2, h // 2), interpolation=cv2.INTER_AREA), (w, h))
        img = cv2.imdecode(cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 45])[1], cv2.IMREAD_COLOR)
    return img


_open: dict = {}


def pictures(jobs, ahead: int = 6):
    """(job, picture) in order, drawn by one process of its own while the card reads."""
    from collections import deque
    from concurrent.futures import ProcessPoolExecutor

    from common import be_kind
    with ProcessPoolExecutor(1, initializer=be_kind) as pool:
        waiting: deque = deque()
        for job in jobs:
            waiting.append((job, pool.submit(_render, job)))
            if len(waiting) >= ahead:
                job, f = waiting.popleft()
                yield job, f.result()
        while waiting:
            job, f = waiting.popleft()
            yield job, f.result()
