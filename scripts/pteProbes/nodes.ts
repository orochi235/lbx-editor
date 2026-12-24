/** The objects a probe is made of, placed on the 24mm tape every probe uses. */
import type { LabelBarcodeData, LabelNodeData, LabelPose, TapeSize } from '../../src/document/label';

export interface Node {
  id: string;
  data: LabelNodeData;
  pose: LabelPose;
}

/** The 24mm tape, in the units the scene uses. `y` runs across the tape. */
export const TAPE: TapeSize = '24mm';
export const TAPE_PT = 68;
/** The centered printable band on a 24mm tape — 128 dots at 180dpi. */
export const BAND_PT = 51.2;
export const BAND_TOP = (TAPE_PT - BAND_PT) / 2;
export const BAND_MID = TAPE_PT / 2;

let seq = 0;
const id = () => `probe-${++seq}`;

/** Round to a thousandth of a point. Coordinates are accumulated by adding
 *  module sizes, and binary floats turn 179.4 into 179.39999999999998 — a
 *  number P-touch has no reason to like and a reader has no reason to trust. */
export const round = (n: number) => Math.round(n * 1000) / 1000;

export const roundPose = (p: LabelPose): LabelPose => ({
  x: round(p.x),
  y: round(p.y),
  width: round(p.width),
  height: round(p.height),
});

export type BarcodeSpec = Partial<LabelBarcodeData> & {
  protocol: LabelBarcodeData['protocol'];
  data: string;
};

export function barcodeData(spec: BarcodeSpec): LabelBarcodeData {
  return {
    kind: 'barcode',
    barWidth: 1.2,
    barRatio: '1:3',
    humanReadable: false,
    humanReadableAlignment: 'CENTER',
    checkDigit: false,
    zeroFill: false,
    opaqueBackground: true,
    ...spec,
  };
}

export const barcode = (pose: LabelPose, spec: BarcodeSpec): Node => ({
  id: id(),
  pose: roundPose(pose),
  data: barcodeData(spec),
});

/**
 * How far outside the symbol the ruler frame sits.
 *
 * Drawn *at* the symbol's own edge the frame is unreadable: a correct symbol
 * hides it under its outermost modules, which is the same picture as a frame
 * that was never drawn. Held off by a gap, correctness becomes something with
 * a shape — an even border all the way round — and any error in the drawn size
 * eats into one side of it before it eats into the other.
 *
 * 5pt clears the 2-module object box at every module size these probes use, so
 * the frame can never be mistaken for the box P-touch draws around a selection.
 */
export const RULER_GAP_PT = 5;

/**
 * A hairline frame held `RULER_GAP_PT` outside `pose` — the ruler a symbol is
 * read against. P-touch draws a rect straight from its own box with no
 * convention in between, which is what makes it a ruler and not another
 * reading of the same guess.
 *
 * The barcode beside it turns its opaque background **off**, which is not a
 * question these probes ask but is the only way the ruler survives to be read.
 * An opaque background covers the symbol and its quiet zone, which for a QR is
 * 4 modules and reaches past this gap; whichever of the two a renderer draws
 * second then hides the other, and the two renderers disagree about which that
 * is. P-touch follows document order, where the ruler is written last, while
 * bil-lbx's parser returns objects grouped by type and lands the rects
 * underneath. With no fill there is nothing to hide behind.
 */
export const ruler = (pose: LabelPose): Node => ({
  id: id(),
  pose: roundPose({
    x: pose.x - RULER_GAP_PT,
    y: pose.y - RULER_GAP_PT,
    width: pose.width + 2 * RULER_GAP_PT,
    height: pose.height + 2 * RULER_GAP_PT,
  }),
  data: { kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000000', strokeWidth: 0.25, fillColor: null },
});

export const caption = (pose: LabelPose, text: string): Node => ({
  id: id(),
  pose: roundPose(pose),
  data: {
    kind: 'text',
    text,
    fontFamily: 'Arial',
    fontSize: 6,
    fontWeight: 400,
    italic: false,
    horizontalAlignment: 'LEFT',
    verticalAlignment: 'TOP',
    color: '#000000',
  },
});

/**
 * A solid black band, built from a zero-height line with a fat pen.
 *
 * A rect would be an outline: this app's rect carries no fill, and export
 * writes no brush for one. A line's pen width is its thickness, so this is the
 * only ink a probe can lay down without embedding a bitmap.
 */
export const inkBand = (x: number, width: number, y: number, thickness: number): Node => ({
  id: id(),
  pose: roundPose({ x, y, width, height: 0 }),
  data: { kind: 'line', strokeStyle: '#000000', strokeWidth: thickness, descending: true },
});
