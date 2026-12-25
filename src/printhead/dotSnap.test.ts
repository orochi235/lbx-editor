import { describe, it, expect } from 'vitest';
import { barcodeModulePt } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import { dotPt, gridAligned, resizedNodePose, snapNodePose, snapToDots } from './dotSnap';
import type { LabelBarcodeData, LabelNodeData } from '@/document/label';

const DPI = 180;
const DOT = dotPt(DPI);

const code128: LabelBarcodeData = {
  kind: 'barcode',
  protocol: 'CODE128',
  data: 'SHELF-42',
  barWidth: 0.3,
  barRatio: '1:3',
  humanReadable: false,
  humanReadableAlignment: 'CENTER',
  checkDigit: false,
  zeroFill: false,
  opaqueBackground: true,
};

const qr: LabelBarcodeData = { ...code128, protocol: 'QRCODE', data: 'hello' };

const dotsPerModule = (data: LabelBarcodeData, pose: { width: number; height: number }) => {
  const symbol = barcodeSymbolOf(data);
  if (!symbol.ok) throw new Error('did not encode');
  return barcodeModulePt(symbol, pose) / DOT;
};

describe('snapToDots', () => {
  it('rounds to the nearest whole dot', () => {
    expect(snapToDots(1.1, DPI) / DOT).toBeCloseTo(3);
  });

  it('never goes below one dot', () => {
    expect(snapToDots(0.01, DPI)).toBeCloseTo(DOT);
  });
});

describe('snapNodePose', () => {
  it('gives a 1D barcode a whole number of dots per module, height untouched', () => {
    const pose = { x: 10, y: 5, width: 60, height: 20 };
    const snapped = snapNodePose(code128, pose, DPI);
    const k = dotsPerModule(code128, snapped);
    expect(k).toBeCloseTo(Math.round(k), 9);
    expect(snapped.height).toBe(20);
    expect({ x: snapped.x, y: snapped.y }).toEqual({ x: 10, y: 5 });
  });

  it('gives a 2D barcode whole-dot cells and a pose that is exactly the grid', () => {
    const pose = { x: 0, y: 0, width: 30, height: 33 };
    const snapped = snapNodePose(qr, pose, DPI);
    const k = dotsPerModule(qr, snapped);
    expect(k).toBeCloseTo(Math.round(k), 9);
    expect(snapped.width).toBeCloseTo(snapped.height, 9);
  });

  it('keeps the right edge when anchored at max', () => {
    const pose = { x: 10, y: 5, width: 60, height: 20 };
    const snapped = snapNodePose(code128, pose, DPI, { x: 'max', y: 'min' });
    expect(snapped.x + snapped.width).toBeCloseTo(70, 9);
  });

  it('leaves everything else alone', () => {
    const rect: LabelNodeData = {
      kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000', strokeWidth: 1, fillColor: null,
    };
    const pose = { x: 1.23, y: 4.56, width: 7.89, height: 10.11 };
    expect(snapNodePose(rect, pose, DPI)).toBe(pose);
  });
});

describe('gridAligned', () => {
  it('moves a pose to the nearest dot, rows counted from the band top', () => {
    const grid = { dpi: DPI, originY: 8.3 };
    const at = gridAligned({ x: 5, y: 12.55, width: 9, height: 9 }, grid);
    expect(at.x / DOT).toBeCloseTo(Math.round(at.x / DOT), 9);
    expect((at.y - grid.originY) / DOT).toBeCloseTo(Math.round((at.y - grid.originY) / DOT), 9);
    expect(Math.abs(at.x - 5)).toBeLessThanOrEqual(DOT / 2 + 1e-9);
    expect({ width: at.width, height: at.height }).toEqual({ width: 9, height: 9 });
  });
});

describe('resizedNodePose', () => {
  const from = snapNodePose(qr, { x: 10, y: 5, width: 25, height: 25 }, DPI);

  it.each(['width', 'height'] as const)('lets a 2D barcode grow and shrink by its %s alone', (side) => {
    for (const size of [from[side] * 2, from[side] / 3]) {
      const next = resizedNodePose(qr, from, { ...from, [side]: size }, DPI);
      expect(next[side]).toBeCloseTo(size, 0);
      expect(next.width).toBeCloseTo(next.height, 9);
      expect(snapNodePose(qr, next, DPI).width).toBeCloseTo(next.width, 9);
    }
  });

  it('keeps the far edge a handle holds', () => {
    const next = resizedNodePose(qr, from, { ...from, x: 0, width: from.width + 10 }, DPI, { x: 'max', y: 'min' });
    expect(next.x + next.width).toBeCloseTo(from.x + from.width, 9);
    expect(next.y).toBe(from.y);
  });

  it('goes by the corner a drag holds, even level with where it began', () => {
    const corner = { x: 'min', y: 'min' } as const;
    const level = { ...from, width: from.width * 2 };
    const upright = { ...from, height: from.height * 2 };
    for (const to of [level, upright]) {
      expect(resizedNodePose(qr, from, to, DPI, corner).width).toBeCloseTo(from.width, 9);
    }
    expect(resizedNodePose(qr, from, level, DPI, { x: 'min', y: 'free' }).width).toBeCloseTo(level.width, 9);
  });

  it('fits inside a box given both sides', () => {
    const box = { ...from, width: 60, height: 40 };
    expect(resizedNodePose(qr, from, box, DPI)).toEqual(snapNodePose(qr, box, DPI));
  });
});

it('takes a half-module barcode of 3 dots down to 2, whatever its length', () => {
  for (let n = 1; n <= 20; n++) {
    const half = { ...code128, protocol: 'CODE39' as const, data: 'A'.repeat(n), barRatio: '1:2.5' };
    const symbol = barcodeSymbolOf(half);
    if (!symbol.ok || symbol.kind !== '1d') throw new Error('did not encode');
    const pose = { x: 0, y: 0, width: symbol.totalModules * 3 * DOT, height: 20 };
    expect(dotsPerModule(half, snapNodePose(half, pose, DPI)), `${n}`).toBeCloseTo(2, 6);
  }
});

it('gives half-module bars an even number of dots', () => {
  const half = { ...code128, protocol: 'CODE39' as const, data: 'ABC', barRatio: '1:2.5' };
  for (const width of [30, 60, 75, 100]) {
    const pose = snapNodePose(half, { x: 0, y: 0, width, height: 20 }, DPI);
    expect(dotsPerModule(half, pose) % 2).toBeCloseTo(0, 9);
  }
});
