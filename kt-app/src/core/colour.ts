// Colour maths for the paint pages: how alike two paints look, what colour a paint is called, and which text reads on it.

export type Lab = [L: number, a: number, b: number];

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** sRGB hex to CIELAB (D65). */
export function lab(hex: string): Lab {
  const [r, g, b] = rgb(hex).map((c) => linear(c / 255));
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389) / 27 / 116 + 16 / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const RAD = Math.PI / 180;

/** CIEDE2000 difference: about 1 is the smallest a trained eye sees, 5 is close, 10 is clearly another colour. */
export function difference(p: Lab, q: Lab): number {
  const [L1, a1, b1] = p;
  const [L2, a2, b2] = q;
  const cMean = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(cMean ** 7 / (cMean ** 7 + 25 ** 7)));
  const x1 = a1 * (1 + g);
  const x2 = a2 * (1 + g);
  const c1 = Math.hypot(x1, b1);
  const c2 = Math.hypot(x2, b2);
  const angle = (y: number, x: number): number => (x === 0 && y === 0 ? 0 : (Math.atan2(y, x) / RAD + 360) % 360);
  const h1 = angle(b1, x1);
  const h2 = angle(b2, x2);
  const grey = c1 * c2 === 0;
  let dh = grey ? 0 : h2 - h1;
  if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dL = L2 - L1;
  const dC = c2 - c1;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * RAD);
  const Lm = (L1 + L2) / 2;
  const cm = (c1 + c2) / 2;
  let hm = h1 + h2;
  if (!grey) {
    if (Math.abs(h1 - h2) > 180) hm += hm < 360 ? 360 : -360;
    hm /= 2;
  }
  const t = 1 - 0.17 * Math.cos((hm - 30) * RAD) + 0.24 * Math.cos(2 * hm * RAD) + 0.32 * Math.cos((3 * hm + 6) * RAD) - 0.2 * Math.cos((4 * hm - 63) * RAD);
  const sL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const sC = 1 + 0.045 * cm;
  const sH = 1 + 0.015 * cm * t;
  const turn = -Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * RAD) * 2 * Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7));
  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + turn * (dC / sC) * (dH / sH));
}

/** What people call the colour, for searching: "blue", "bone", "steel"... Colours on a border get both words. */
export function colourFamily(hex: string, metallic = false): string {
  const [L, a, b] = lab(hex);
  const chroma = Math.hypot(a, b);
  const hue = (Math.atan2(b, a) / RAD + 360) % 360;
  if (metallic) {
    if (chroma < 11) return L < 40 ? 'dark steel' : 'silver steel';
    if (hue < 25 || hue > 300) return 'purple metal';
    if (hue > 115) return hue < 200 ? 'green metal' : 'blue metal';
    return hue < 66 ? 'copper bronze' : L < 48 ? 'bronze brass' : 'gold brass';
  }
  if (L < 14 && chroma < 12) return 'black';
  if (chroma < 7) return L > 92 ? 'white' : L < 30 && hue > 15 && hue < 90 && chroma > 3 ? 'grey brown' : 'grey';
  if (L > 72 && chroma < 34 && hue > 40 && hue < 112) return hue < 72 ? 'flesh skin' : 'bone cream';
  if ((hue < 12 || hue >= 340) && L > 38 && L <= 55 && chroma > 30) return 'pink magenta red crimson';
  if (hue < 20 || hue >= 345) return L > 55 ? 'pink' : chroma < 24 ? 'brown red' : 'red crimson';
  if (hue < 48) return L > 66 ? 'flesh skin pink' : chroma < 34 ? (L < 40 && chroma > 24 && hue < 40 ? 'red brown' : 'brown') : hue > 41 && chroma > 55 ? 'red orange' : 'red';
  if (hue < 76) return chroma > 58 && L > 48 ? (hue > 64 ? 'orange yellow' : 'orange') : L > 66 && chroma < 45 ? 'flesh skin' : 'brown';
  if (hue < 105) return L > 62 && chroma > 45 ? 'yellow' : L > 60 ? 'khaki sand' : 'brown ochre';
  if (hue < 125) return L > 78 && chroma > 60 ? 'yellow' : 'green olive';
  if (hue < 172) return 'green';
  if (hue < 222) return 'turquoise teal';
  if (hue < (chroma > 30 ? 303 : 290)) return 'blue';
  if (hue < 303) return 'blue purple violet';
  if (hue < 322) return 'purple violet';
  return L > 58 && chroma > 20 ? 'pink magenta' : 'purple magenta';
}

/** Black or white, whichever reads better on the colour. */
export function inkOn(hex: string): '#000' | '#FFF' {
  const [r, g, b] = rgb(hex).map((c) => linear(c / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#FFF';
}
