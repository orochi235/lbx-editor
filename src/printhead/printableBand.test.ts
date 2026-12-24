import { describe, it, expect } from 'vitest';
import { printableBandPt } from './printableBand';

// PT-P710BT-like geometry: 180 dpi, 24mm tape = 68pt, 128 printable dots.
const GEOM = { tapeWidthPt: 68, printableDots: 128, dpi: 180 };

describe('printableBandPt', () => {
  it('centers the printable dots (as points) in the tape width', () => {
    const band = printableBandPt(GEOM);
    expect(band.height).toBeCloseTo(128 * (72 / 180), 10); // 51.2 pt
    expect(band.y).toBeCloseTo((68 - 51.2) / 2, 10); // 8.4 pt margins
  });
});
