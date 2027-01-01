// The one small picture of fine grit on the ground of the app's pages and of About & Help (css/offline.css, --kt-grit): 128 by 128
// points, each its own, so it repeats without a seam. Most points are clear; the rest are light or dark specks. --kt-noise of the
// painted swatches was tried first: it is dark only and coarser, and its small square shows as a pattern on a large ground.
// The light must stay weak: on the page colour (#161618) no speck may be lighter than #242424, where the orange just reaches a contrast
// of 4.5. White at 13 of 255 gives #222224.  node scripts/ground-grit.ts  prints it as the address css/offline.css holds.
import { crc32, deflateSync } from 'node:zlib';

const SIZE = 128;
/** [grey, opacity of 255, share of the points]: clear, a strong and a weak light speck, a dark one. */
const SPECKS: [number, number, number][] = [[0, 0, 0.85], [255, 13, 0.09], [255, 7, 0.04], [0, 60, 0.02]];

const chunk = (name: string, data: Uint8Array) => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
};

/** As the address of a PNG: four colours, 2 bits a point. The same picture on every run. */
function gritPicture(): string {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = Buffer.alloc(SIZE * (1 + SIZE / 4));
  for (let i = 0; i < SIZE * SIZE; i++) {
    let r = random();
    const kind = Math.max(0, SPECKS.findIndex(([, , share]) => (r -= share) < 0));
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    rows[y * (1 + SIZE / 4) + 1 + (x >> 2)] |= kind << (6 - 2 * (x % 4));
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(SIZE, 0);
  head.writeUInt32BE(SIZE, 4);
  head.set([2, 3], 8);
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('PLTE', Buffer.from(SPECKS.flatMap(([grey]) => [grey, grey, grey]))),
    chunk('tRNS', Buffer.from(SPECKS.map(([, opacity]) => opacity))), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

console.log(gritPicture());
