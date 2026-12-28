// The one small picture of noise that makes the grain of a painted swatch (index.css, .kt-grain): 64 by 64 points, black, only their
// opacity differs. It is what the accepted sample drew: SVG's feTurbulence (fractalNoise, baseFrequency 1.1, 2 octaves, tiled) with
// the opacity 6 * noise - 3.3, in 16 steps.  node scripts/plate-noise.ts  prints it as the address index.css holds.
import { crc32, deflateSync } from 'node:zlib';

const SIZE = 64;
const SEED = 3;

/** The noise of the SVG specification (Filter Effects, feTurbulence), one channel, stitched so that the picture repeats without a seam. */
export function noise(): number[] {
  const N = 256;
  const lattice: number[] = [];
  const gradient: [number, number][] = [];
  let seed = SEED;
  const random = () => { seed = 16807 * (seed % 127773) - 2836 * Math.floor(seed / 127773); if (seed <= 0) seed += 2147483647; return seed; };
  for (let i = 0; i < N; i++) {
    lattice[i] = i;
    const x = ((random() % (N + N)) - N) / N;
    const y = ((random() % (N + N)) - N) / N;
    const s = Math.hypot(x, y) || 1;
    gradient[i] = [x / s, y / s];
  }
  for (let i = N - 1; i > 0; i--) { const j = random() % N; [lattice[i], lattice[j]] = [lattice[j], lattice[i]]; }
  const curve = (t: number) => t * t * (3 - 2 * t);
  const mix = (t: number, a: number, b: number) => a + t * (b - a);
  const at = (x: number, y: number, period: number) => {
    const [bx, by] = [Math.floor(x), Math.floor(y)];
    const [rx, ry] = [x - bx, y - by];
    const g = (i: number, j: number) => { const [u, v] = gradient[lattice[(lattice[(bx + i) % period] + ((by + j) % period)) % N]]; return (rx - i) * u + (ry - j) * v; };
    return mix(curve(ry), mix(curve(rx), g(0, 0), g(1, 0)), mix(curve(rx), g(0, 1), g(1, 1)));
  };
  const period = Math.round(1.1 * SIZE);
  const out: number[] = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [u, v] = [((x + 0.5) * period) / SIZE, ((y + 0.5) * period) / SIZE];
    out.push((at(u, v, period) + at(2 * u, 2 * v, 2 * period) / 2 + 1) / 2);
  }
  return out;
}

const chunk = (name: string, data: Uint8Array) => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
};

/** As the address of a PNG: 16 blacks of rising opacity, 4 bits a point. */
export function noisePicture(): string {
  const steps = noise().map((n) => Math.round(15 * Math.min(1, Math.max(0, 6 * n - 3.3))));
  const rows = Buffer.alloc(SIZE * (1 + SIZE / 2));
  // eslint-disable-next-line oxc/bad-bitwise-operator -- two points of 4 bits share a byte
  steps.forEach((v, i) => { const [x, y] = [i % SIZE, Math.floor(i / SIZE)]; rows[y * (1 + SIZE / 2) + 1 + (x >> 1)] |= x % 2 ? v : v << 4; });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(SIZE, 0);
  head.writeUInt32BE(SIZE, 4);
  head.set([4, 3], 8);
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('PLTE', Buffer.alloc(48)), chunk('tRNS', Buffer.from(Array.from({ length: 16 }, (_, i) => i * 17))),
    chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').at(-1)!)) console.log(noisePicture());
