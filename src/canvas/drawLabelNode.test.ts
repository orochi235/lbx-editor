/**
 * The barcode's two colors are renderer-picked, not document-stored: the bars
 * are ink, the background is paper, and neither is a field the user sets. They
 * arrive through drawLabelNode's `colors` parameter, whose defaults are the
 * print values — so a call site that forgets the argument prints correctly
 * rather than printing a black box over the label.
 */
import { describe, it, expect } from 'vitest';
import { asNodeId, isSolidPaint, rectPath, roundRectPath, type DrawCommand } from '@weasel-js/core';
import { drawLabelNode } from './drawLabelNode';
import { barcodeBackgroundRect } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import type { LabelBarcodeData, LabelNode, LabelPose, LabelRectData, LabelTextData } from '@/document/label';

const pose: LabelPose = { x: 20, y: 12, width: 60, height: 24 };

const barcodeData: LabelBarcodeData = {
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

const node = (over: Partial<LabelBarcodeData> = {}): LabelNode => ({
  kind: 'mark',
  id: asNodeId('n1'),
  layer: 'objects',
  parent: null,
  pose,
  data: { ...barcodeData, ...over },
});

/** Solid-fill colors, in paint order. */
function fills(commands: DrawCommand[]): string[] {
  return commands.flatMap((c) =>
    c.kind === 'path' && isSolidPaint(c.fill?.paint) ? [c.fill.paint.color] : [],
  );
}

describe('drawLabelNode, barcode colors', () => {
  it('defaults to black bars on a white background', () => {
    const painted = fills(drawLabelNode(node(), pose));

    // The background is first, so it paints under the bars.
    expect(painted[0]).toBe('#ffffff');
    expect(new Set(painted.slice(1))).toEqual(new Set(['#000000']));
  });

  it('uses the cassette ink and tape colors when given them', () => {
    const painted = fills(
      drawLabelNode(node(), pose, { ink: '#2149c0', paper: '#f7d117' }),
    );

    expect(painted[0]).toBe('#f7d117');
    expect(new Set(painted.slice(1))).toEqual(new Set(['#2149c0']));
  });

  it('draws no background when the flag is off', () => {
    const painted = fills(drawLabelNode(node({ opaqueBackground: false }), pose));

    expect(new Set(painted)).toEqual(new Set(['#000000']));
  });

  it('covers exactly the pose plus its quiet zone', () => {
    const symbol = barcodeSymbolOf(barcodeData);
    if (!symbol.ok) throw new Error('fixture should encode');
    const expected = barcodeBackgroundRect(symbol, pose);

    const [background] = drawLabelNode(node(), pose);
    // rectPath returns the RectPath fast-path subtype, which carries
    // x/y/width/height directly rather than a point list.
    if (background?.kind !== 'path' || background.path.kind !== 'rect') {
      throw new Error('expected a rect path');
    }
    const { x, y, width, height } = background.path;
    expect({ x, y, width, height }).toEqual(expected);

    // And that really is wider than the pose, on both sides. The fixture is a
    // 1D symbol, whose quiet zone is horizontal only — the requirement above
    // and below the bars is bar height, not blank margin — so the background
    // is exactly the pose tall.
    expect(x).toBeLessThan(pose.x);
    expect(x + width).toBeGreaterThan(pose.x + pose.width);
    expect(y).toBe(pose.y);
    expect(height).toBe(pose.height);
  });

  it('inks the human-readable band too, not just the bars', () => {
    // A text command keeps its color on each run, not in a path fill, so
    // `fills` above can't see this one — and without its own assertion the
    // band could go back to hardcoded black with every other test still green.
    const commands = drawLabelNode(
      node({ humanReadable: true }), pose, { ink: '#2149c0', paper: '#f7d117' },
    );
    const text = commands.find((c) => c.kind === 'text');
    if (text?.kind !== 'text') throw new Error('expected a text command');

    expect(text.runs.map((r) => r.fill)).toEqual(
      text.runs.map(() => ({ paint: { color: '#2149c0' } })),
    );
  });

  it('gives an unencodable barcode a placeholder, never a background', () => {
    // No symbol means no quiet zone to compute, and printPreflight blocks the
    // job anyway. A paper-colored rect here would mask artwork for a barcode
    // that is never going to print.
    const painted = fills(
      drawLabelNode(
        node({ protocol: 'EAN13', data: 'nope' }), pose, { ink: '#2149c0', paper: '#f7d117' },
      ),
    );

    expect(painted).toEqual(['#f6f6f6']);
  });

  it('backs a 2d symbol as well as a 1d one', () => {
    const qr = node({ protocol: 'QRCODE', data: 'https://example.com', humanReadable: false });
    const painted = fills(drawLabelNode(qr, pose, { ink: '#2149c0', paper: '#f7d117' }));

    expect(painted[0]).toBe('#f7d117');
    expect(new Set(painted.slice(1))).toEqual(new Set(['#2149c0']));
  });
});

describe('drawLabelNode text', () => {
  const textNode = (horizontalAlignment: LabelTextData['horizontalAlignment']): LabelNode => ({
    kind: 'mark',
    id: asNodeId('t1'),
    layer: 'objects',
    parent: null,
    pose,
    data: {
      kind: 'text',
      text: 'one two three four five six seven',
      fontFamily: 'Inter',
      fontSize: 8,
      fontWeight: 400,
      italic: false,
      horizontalAlignment,
      verticalAlignment: 'TOP',
      color: '#000000',
    },
  });

  it('asks the renderer to justify a JUSTIFY box, and only that one', () => {
    const [justified] = drawLabelNode(textNode('JUSTIFY'), pose);
    const [left] = drawLabelNode(textNode('LEFT'), pose);
    if (justified?.kind !== 'text' || left?.kind !== 'text') throw new Error('expected text commands');

    expect(justified.justify).toBe(true);
    expect(justified.maxWidth).toBe(pose.width);
    expect(left.justify).toBe(false);
  });
});

describe('drawLabelNode, rectangles', () => {
  const rect = (over: Partial<LabelRectData> = {}) => drawLabelNode({
    ...node(),
    data: { kind: 'rect', rounded: false, roundness: 6, strokeStyle: '#123456', strokeWidth: 1, fillColor: null, ...over },
  }, pose);
  const path = (commands: DrawCommand[]) => commands.flatMap((c) => (c.kind === 'path' ? [c] : []))[0]!;

  it('rounds the corners by the radius it was given', () => {
    expect(path(rect({ rounded: true })).path).toEqual(roundRectPath(20, 12, 60, 24, 6));
    expect(path(rect()).path).toEqual(rectPath(20, 12, 60, 24));
  });

  it('draws no outline at a width of zero', () => {
    expect(path(rect({ strokeWidth: 0, fillColor: '#000000' })).stroke).toBeUndefined();
    expect(path(rect()).stroke).toBeDefined();
  });
});
