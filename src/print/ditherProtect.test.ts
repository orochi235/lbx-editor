import { describe, it, expect } from 'vitest';
import { isDitherProtected, protectedRegions } from './ditherProtect';
import { barcodeModulePt } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import type { LabelBarcodeData, LabelNodeData, LabelPose } from '@/document/label';

const GEOMETRY = { band: { y: 10 }, dpi: 180 };
const SCALE = 180 / 72;

const barcode = (over: Partial<LabelBarcodeData> = {}): LabelBarcodeData => ({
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
  ...over,
});

const pose: LabelPose = { x: 20, y: 12, width: 40, height: 20 };

function node(data: LabelNodeData, p: LabelPose = pose) {
  return { pose: p, data };
}

describe('protectedRegions', () => {
  it('maps a barcode pose into dot space, past the band and the quiet zone', () => {
    const symbol = barcodeSymbolOf(barcode());
    if (!symbol.ok) throw new Error('fixture should encode');
    const quiet = symbol.quiet.left * barcodeModulePt(symbol, pose);

    const [rect] = protectedRegions([node(barcode())], GEOMETRY);

    // Dither space starts at the top of the printable band, not the tape.
    // Code 128's quiet zone is horizontal only, so the region is the pose tall.
    expect(rect).toEqual({
      x: (pose.x - quiet) * SCALE,
      y: (pose.y - GEOMETRY.band.y) * SCALE,
      width: (pose.width + quiet * 2) * SCALE,
      height: pose.height * SCALE,
    });
  });

  it('covers the human-readable text as well as the bars', () => {
    // The text sits inside the pose, below the bars. Small type at 180 dpi is
    // no better served by a dither pattern than the bars are.
    const withText = protectedRegions([node(barcode({ humanReadable: true }))], GEOMETRY);
    const withoutText = protectedRegions([node(barcode())], GEOMETRY);

    expect(withText[0]!.height).toBe(withoutText[0]!.height);
  });

  it('protects nothing for a payload that will not encode', () => {
    // It draws as a placeholder box and print refuses it — there's no symbol
    // whose geometry needs preserving.
    // Code 39 has no '@' in its alphabet (and uppercases what it can).
    expect(protectedRegions([node(barcode({ data: 'a@b', protocol: 'CODE39' }))], GEOMETRY))
      .toEqual([]);
  });

  const text: LabelNodeData = {
    kind: 'text',
    text: 'Shelf A',
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: 400,
    italic: false,
    horizontalAlignment: 'LEFT',
    verticalAlignment: 'TOP',
    color: '#000',
  };
  const image: LabelNodeData = { kind: 'image', src: '', originalName: 'photo.png', mimeType: 'image/png' };

  it('leaves images to the dither by default, since tone is what it is for', () => {
    expect(protectedRegions([node(image)], GEOMETRY)).toEqual([]);
  });

  it('protects text by default, as its pose box', () => {
    expect(protectedRegions([node(text)], GEOMETRY)).toEqual([{
      x: pose.x * SCALE,
      y: (pose.y - GEOMETRY.band.y) * SCALE,
      width: pose.width * SCALE,
      height: pose.height * SCALE,
    }]);
  });

  it('widens a stroked shape by half its stroke, which lies outside the pose', () => {
    const rect: LabelNodeData = {
      kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000', strokeWidth: 2, fillColor: null,
    };
    const [region] = protectedRegions([node(rect)], GEOMETRY);
    expect(region!.x).toBeCloseTo((pose.x - 1) * SCALE);
    expect(region!.width).toBeCloseTo((pose.width + 2) * SCALE);
  });

  const covers = (data: LabelNodeData, x: number, y: number) => protectedRegions([node(data)], GEOMETRY).some((r) => {
    const px = x * SCALE;
    const py = (y - GEOMETRY.band.y) * SCALE;
    return px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;
  });
  const frame = {
    kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000', strokeWidth: 2, fillColor: null,
  } satisfies LabelNodeData;

  it('leaves what an unfilled frame surrounds to the dither', () => {
    const middle = [pose.x + pose.width / 2, pose.y + pose.height / 2] as const;
    expect(covers(frame, ...middle)).toBe(false);
    expect(covers({ ...frame, fillColor: '#000' }, ...middle)).toBe(true);
    for (const x of [pose.x, pose.x + pose.width]) expect(covers(frame, x, middle[1])).toBe(true);
    for (const y of [pose.y, pose.y + pose.height]) expect(covers(frame, middle[0], y)).toBe(true);
    expect(protectedRegions([node({ ...frame, strokeWidth: 0 })], GEOMETRY)).toEqual([]);
  });

  it('protects the turn of a rounded corner', () => {
    const inward = 6 * (1 - Math.SQRT1_2);
    for (const x of [pose.x + inward, pose.x + pose.width - inward]) {
      for (const y of [pose.y + inward, pose.y + pose.height - inward]) {
        expect(covers({ ...frame, rounded: true, roundness: 6 }, x, y)).toBe(true);
      }
    }
  });

  it('follows the per-object flag either way', () => {
    expect(protectedRegions([node({ ...text, noDither: false })], GEOMETRY)).toEqual([]);
    expect(protectedRegions([node({ ...image, noDither: true })], GEOMETRY)).toHaveLength(1);
  });

  it('returns one region per barcode', () => {
    const regions = protectedRegions(
      [node(barcode()), node(barcode({ data: 'OTHER' }), { ...pose, x: 100 })],
      GEOMETRY,
    );

    expect(regions).toHaveLength(2);
    expect(regions[1]!.x).toBeGreaterThan(regions[0]!.x);
  });

  it('gives a 2D symbol the tighter quiet zone its spec asks for', () => {
    const qr = barcode({ protocol: 'QRCODE', data: 'https://example.com' });
    const symbol = barcodeSymbolOf(qr);
    if (!symbol.ok) throw new Error('fixture should encode');

    const [rect] = protectedRegions([node(qr)], GEOMETRY);
    const pad = (pose.x - rect!.x / SCALE) / barcodeModulePt(symbol, pose);

    expect(pad).toBeCloseTo(4, 6);
  });
});

describe('isDitherProtected', () => {
  it('protects barcodes, text and shapes by default, and not images', () => {
    expect(isDitherProtected(barcode())).toBe(true);
    expect(isDitherProtected({ kind: 'image', src: '', originalName: '', mimeType: 'image/png' })).toBe(false);
    expect(isDitherProtected({
      kind: 'line', strokeStyle: '#000', strokeWidth: 1, descending: false,
    })).toBe(true);
  });

  it('follows the per-object flag, except on barcodes', () => {
    expect(isDitherProtected({ kind: 'image', src: '', originalName: '', mimeType: 'image/png', noDither: true })).toBe(true);
    expect(isDitherProtected({
      kind: 'line', strokeStyle: '#000', strokeWidth: 1, descending: false, noDither: false,
    })).toBe(false);
  });
});
