/** Barcodes placed so one module is a round number of points. */
import { barcodeSymbolOf } from '../../src/document/barcodeSymbol';
import type { LabelPose } from '../../src/document/label';
import { BAND_MID, barcode, barcodeData, round, roundPose, RULER_GAP_PT, ruler, type BarcodeSpec, type Node } from './nodes';

export interface Placed {
  node: Node;
  ruler: Node;
  pose: LabelPose;
  cols: number;
  rows: number;
}

/**
 * A 2D barcode sized so one module is exactly `modulePt`, centered across the
 * tape.
 *
 * `barcodeModulePt` is `min(width / cols, height / (rows * rowHeight))`, so a
 * pose of exactly that shape makes the module size we export a round number
 * instead of whatever a hand-picked box happens to divide into.
 */
export function place2d(x: number, modulePt: number, spec: BarcodeSpec): Placed {
  const encoded = barcodeSymbolOf(barcodeData(spec));
  if (!encoded.ok || encoded.kind !== '2d') {
    throw new Error(`${spec.protocol} "${spec.data}": ${encoded.ok ? `encoded as ${encoded.kind}` : encoded.detail}`);
  }
  const width = encoded.cols * modulePt;
  const height = encoded.rows * encoded.rowHeightModules * modulePt;
  const pose = roundPose({ x, y: BAND_MID - height / 2, width, height });
  const measured = { opaqueBackground: false, ...spec };
  return { node: barcode(pose, measured), ruler: ruler(pose), pose, cols: encoded.cols, rows: encoded.rows };
}

/** A 1D barcode sized so one narrow module is exactly `modulePt`. */
export function place1d(x: number, heightPt: number, modulePt: number, spec: BarcodeSpec): Placed & { modules: number } {
  const encoded = barcodeSymbolOf(barcodeData(spec));
  if (!encoded.ok || encoded.kind !== '1d') {
    throw new Error(`${spec.protocol} "${spec.data}": ${encoded.ok ? `encoded as ${encoded.kind}` : encoded.detail}`);
  }
  const pose = roundPose({
    x,
    y: BAND_MID - heightPt / 2,
    width: encoded.totalModules * modulePt,
    height: heightPt,
  });
  // Same reason as `place2d`: the ruler has to outlive the symbol's fill. A
  // probe that means to ask about the brush states it and wins the spread.
  const measured = { opaqueBackground: false, ...spec };
  return {
    node: barcode(pose, measured),
    ruler: ruler(pose),
    pose,
    cols: encoded.totalModules,
    rows: 1,
    modules: encoded.totalModules,
  };
}

/** The object box a 2D pose exports to — the symbol plus 2 modules per side. */
export const boxOf = (pose: LabelPose, modulePt: number) => ({
  x: round(pose.x - 2 * modulePt),
  y: round(pose.y - 2 * modulePt),
  width: round(pose.width + 4 * modulePt),
  height: round(pose.height + 4 * modulePt),
});

/** Where the next symbol starts: clear of whichever of the ruler frame and the
 *  object box reaches further right, plus a gap wide enough that two frames
 *  never read as one. */
export const advance = (pose: LabelPose, box: { x: number; width: number }) =>
  round(Math.max(box.x + box.width, pose.x + pose.width + RULER_GAP_PT) + 14);
