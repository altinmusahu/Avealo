/**
 * Deterministic decorative patterns (barcodes, QR-style grids). Seeded so the
 * server and client render identical markup.
 */

function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Bar = { x: number; width: number };

/** Bars laid out on a unit-less track; returns bars and total track width. */
export function barcode(seed: string, count = 46): { bars: Bar[]; width: number } {
  const rand = seededRandom(seed);
  const bars: Bar[] = [];
  let x = 0;
  for (let i = 0; i < count; i++) {
    const width = 1 + Math.floor(rand() * 3);
    bars.push({ x, width });
    x += width + 1 + Math.floor(rand() * 2);
  }
  return { bars, width: x };
}

/** A QR-looking module grid with finder patterns in three corners. */
export function qrModules(seed: string, size = 25): boolean[][] {
  const rand = seededRandom(seed);
  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => rand() > 0.52),
  );

  const finder = (row: number, col: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const y = row + r;
        const x = col + c;
        if (y < 0 || x < 0 || y >= size || x >= size) continue;
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        const line = grid[y];
        if (line) line[x] = ring !== 2 && ring !== 4;
      }
    }
  };

  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  return grid;
}
