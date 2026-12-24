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
