// Compares two PNG pictures of the browser, point by point.
import { inflateSync } from 'node:zlib';

export function decode(png) {
  if (png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) throw new Error('This is not a PNG picture');
  let head;
  const data = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    const kind = png.toString('latin1', at + 4, at + 8);
    const part = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
    if (kind === 'IHDR') head = part;
    if (kind === 'IDAT') data.push(part);
  }
  const [width, height, bits, colour, interlaced] = [head.readUInt32BE(0), head.readUInt32BE(4), head[8], head[9], head[12]];
  if (bits !== 8 || interlaced || ![2, 6].includes(colour)) throw new Error('This PNG is of a kind the browser does not make: it cannot be compared');
  const step = colour === 6 ? 4 : 3;
  const line = width * step;
  const raw = inflateSync(Buffer.concat(data));
  if (raw.length !== (line + 1) * height) throw new Error('This PNG is damaged');
  const points = Buffer.alloc(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)];
    const from = y * (line + 1) + 1;
    const to = y * line;
    for (let x = 0; x < line; x++) {
      const left = x >= step ? points[to + x - step] : 0;
      const up = y ? points[to + x - line] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const corner = x >= step && y ? points[to + x - line - step] : 0;
        const [l, u, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = l <= u && l <= c ? left : u <= c ? up : corner;
      }
      points[to + x] = raw[from + x] + guess;
    }
  }
  return { width, height, step, points };
}

/** Nothing when every point is the same; else how many differ, where, and by how much (of 255). */
export function pictureDiff(one, two) {
  if (one.equals(two)) return undefined;
  const [a, b] = [decode(one), decode(two)];
  if (a.width !== b.width || a.height !== b.height) return { size: `${a.width}x${a.height} against ${b.width}x${b.height}` };
  let points = 0;
  let most = 0;
  let [left, top, right, bottom] = [a.width, a.height, -1, -1];
  for (let i = 0; i < a.width * a.height; i++) {
    let by = 0;
    for (let c = 0; c < 4; c++) by = Math.max(by, Math.abs((c < a.step ? a.points[i * a.step + c] : 255) - (c < b.step ? b.points[i * b.step + c] : 255)));
    if (!by) continue;
    points++;
    most = Math.max(most, by);
    const [x, y] = [i % a.width, Math.floor(i / a.width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  return points ? { points, box: [left, top, right, bottom], most } : undefined;
}

/**
 * How far apart, of 255, the last own take of the older build and the last take of the newer one may be at a point before
 * that is a change and no noise, whatever an earlier take showed. The strongest noise seen between two builds of `main` on the
 * real site was 32 (26 Dec 2026, the Space Marines page).
 */
export const STRONG = 40;

/**
 * One part of a page, taken several times: `as` by the older build (its takes, then those of the control), `bs` by the newer one.
 * `change`: points where no take of b has a colour that a drew there, as strong as on the last take. `flash`: points where one
 * take of b was further from a's colours than that: the strongest take (`take`, from 1), and in `each` how strong every take of b
 * was. A take of another size than the last one gives a `flash` with `size`, the first such take (`take`) and all of them (`takes`). `seen`: points that differed and are drawing noise, because a drew every colour that b drew there. One point can stand
 * under `change` and under `flash`. `own` is how many of `as` are the older build's own takes, not the control's: where the
 * last of those and the last take of b are more than STRONG apart, the point is a change and nothing else, whatever a drew
 * once (a first visit can look like a newer build that is stuck in that colour, or in one near it). The same holds for the height: where the older build's last
 * own take and the newer build's last take differ in size, that is a change, and `size` names both.
 */
export function compareTakes(as, bs, own = as.length) {
  const [a, b] = [as.map(decode), bs.map(decode)];
  const size = (p) => `${p.width}x${p.height}`;
  const now = b.at(-1);
  // Before anything else: a lasting change of size is a difference, also when some other take of either side had the other size
  if (size(a[own - 1]) !== size(now)) return { change: { size: `${size(a[own - 1])} against ${size(now)}` } };
  const unlike = b.flatMap((p, k) => (size(p) === size(now) ? [] : [k + 1]));
  if (unlike.length) return { flash: { take: unlike[0], takes: unlike, size: `${size(now)} against ${size(b[unlike[0] - 1])}` } };
  const drawn = a.filter((p) => size(p) === size(now));
  const before = a[own - 1];
  const value = (p, i, c) => (c < p.step ? p.points[i * p.step + c] : 255);
  const by = (p, q, i) => { let most = 0; for (let c = 0; c < 4; c++) most = Math.max(most, Math.abs(value(p, i, c) - value(q, i, c))); return most; };
  const tally = () => ({ points: 0, most: 0, box: [now.width, now.height, -1, -1] });
  const add = (t, i, most) => {
    const [x, y] = [i % now.width, Math.floor(i / now.width)];
    t.points++;
    t.most = Math.max(t.most, most);
    if (x < t.box[0]) t.box[0] = x;
    if (y < t.box[1]) t.box[1] = y;
    if (x > t.box[2]) t.box[2] = x;
    if (y > t.box[3]) t.box[3] = y;
  };
  const [change, seen, flashes] = [tally(), tally(), b.map(tally)];
  const all = [...drawn, ...b];
  const far = [];
  for (let i = 0; i < now.width * now.height; i++) {
    let same = true;
    for (let k = 1; same && k < all.length; k++) for (let c = 0; c < 3; c++) if (all[k].points[i * all[k].step + c] !== all[0].points[i * all[0].step + c]) { same = false; break; }
    if (same) continue;
    // How far each take of b is from the nearest colour a drew at this point: 0 when a drew it too. Plain loops: a page can differ in millions of points
    let [met, all0] = [false, true];
    for (let k = 0; k < b.length; k++) {
      let near = 256;
      for (let n = 0; near && n < drawn.length; n++) near = Math.min(near, by(drawn[n], b[k], i));
      far[k] = near;
      if (near) all0 = false; else met = true;
    }
    const lasting = by(before, now, i);
    if (lasting > STRONG) { add(change, i, lasting); continue; }
    if (all0) { let most = 0; for (const p of all) most = Math.max(most, by(p, all[0], i)); add(seen, i, most); continue; }
    // Not all of b's colours were a's. A change where the last take's colour was never a's, as strong as on that take. A take that was further off than the last one is a flash as well
    const rest = met ? 0 : far[b.length - 1];
    if (!met) add(change, i, rest);
    for (let k = 0; k < b.length; k++) if (far[k] > rest) add(flashes[k], i, far[k]);
  }
  const worst = flashes.map((f, k) => ({ take: k + 1, ...f })).sort((p, q) => q.most - p.most || q.points - p.points)[0];
  worst.each = flashes.map((f) => f.most);
  return Object.fromEntries(Object.entries({ change, flash: worst, seen }).filter(([, t]) => t.points));
}
