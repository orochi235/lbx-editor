/**
 * Whole-printer-dot sizing. The head lays dots on a fixed grid, so a barcode
 * module 2.4 dots wide prints as a mix of 2- and 3-dot bars; a whole number
 * of dots per module prints every module the same width, at any position.
 *
 * Pure: node data and pose in, pose out. `useWholeDotBarcodes` runs
 * `snapNodePose` over every edit the scene commits; a resize and an insert
 * call it too, so the drag previews the size the release will keep.
 */
import { barcodeModulePt, symbologyOf } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import type { LabelNodeData, LabelPose } from '@/document/label';

/** Which edge stays put when a size changes: `max` keeps the right (or
 *  bottom) edge, as dragging a left (or top) handle does. Anything else keeps
 *  the left (or top). The kit's resize anchor has the same shape. */
export interface SnapAnchor {
  x: 'min' | 'max' | 'free';
  y: 'min' | 'max' | 'free';
}

/** Outweighs rounding error, and nothing else. */
const TIE_PT = 1e-6;

const TOP_LEFT: SnapAnchor = { x: 'min', y: 'min' };

export function dotPt(dpi: number): number {
  return 72 / dpi;
}

/** `value` rounded to a whole number of dots, never below one. */
export function snapToDots(valuePt: number, dpi: number): number {
  const dot = dotPt(dpi);
  return Math.max(1, Math.round(valuePt / dot)) * dot;
}

function resized(pose: LabelPose, width: number, height: number, anchor: SnapAnchor): LabelPose {
  return {
    x: anchor.x === 'max' ? pose.x + pose.width - width : pose.x,
    y: anchor.y === 'max' ? pose.y + pose.height - height : pose.y,
    width,
    height,
  };
}

/** A barcode's pose resized so each module is a whole number of dots; any
 *  other node, or a barcode that doesn't encode, comes back unchanged. */
export function snapNodePose(
  data: LabelNodeData,
  pose: LabelPose,
  dpi: number,
  anchor: SnapAnchor = TOP_LEFT,
  sizedBy: { width: number; height: number } = pose,
): LabelPose {
  if (data.kind !== 'barcode') return pose;
  const symbol = barcodeSymbolOf(data);
  if (!symbol.ok) return pose;

  if (symbol.kind === '1d') {
    // Wide bars of 2.5 modules need an even number of dots to come out whole.
    const perModule = symbol.bars.every((bar) => Number.isInteger(bar.x) && Number.isInteger(bar.width)) ? 1 : 2;
    // Halfway between, the smaller: it stays inside the box it was given.
    const module = snapToDots(barcodeModulePt(symbol, sizedBy) / perModule - TIE_PT * (perModule - 1), dpi) * perModule;
    return resized(pose, symbol.totalModules * module, pose.height, anchor);
  }
  const module = snapToDots(barcodeModulePt(symbol, sizedBy), dpi);
  return resized(
    pose,
    symbol.cols * module,
    symbol.rows * symbol.rowHeightModules * module,
    anchor,
  );
}

/** `to`, snapped, for a node that was `from`. A 2D barcode keeps its shape, so
 *  when only one side was set, that side decides and the other follows. A drag's
 *  anchor says which sides it sets; without one, the sides that differ. */
export function resizedNodePose(
  data: LabelNodeData,
  from: LabelPose,
  to: LabelPose,
  dpi: number,
  anchor?: SnapAnchor,
): LabelPose {
  const widthSet = anchor ? anchor.x !== 'free' : to.width !== from.width;
  const heightSet = anchor ? anchor.y !== 'free' : to.height !== from.height;
  const is2d = data.kind === 'barcode' && symbologyOf(data.protocol).kind === '2d';
  if (!is2d || widthSet === heightSet) return snapNodePose(data, to, dpi, anchor);
  return snapNodePose(data, to, dpi, anchor, {
    width: widthSet ? to.width : Infinity,
    height: heightSet ? to.height : Infinity,
  });
}

/** The printer's dot grid in label points: columns from x = 0, rows from the
 *  top of the printable band, which is where the print raster starts. */
export interface DotGrid {
  dpi: number;
  originY: number;
}

/** `pose` moved to the nearest dot-grid corner, size untouched. A symbol whose
 *  edges fall half a dot off the grid prints those edges at the threshold's
 *  mercy, and they resolve differently bar to bar. */
export function gridAligned(pose: LabelPose, grid: DotGrid): LabelPose {
  const dot = dotPt(grid.dpi);
  return {
    ...pose,
    x: Math.round(pose.x / dot) * dot,
    y: grid.originY + Math.round((pose.y - grid.originY) / dot) * dot,
  };
}
