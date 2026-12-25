/**
 * Label-specific types bridging the weasel scene graph and the bil-lbx
 * serialization format. Each scene node carries one of these as its `data`.
 */
import type { BarcodeProtocol, QrEccLevel } from 'bil-lbx';
import type { SceneNode } from '@weasel-js/core';

export interface LabelTextData {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  horizontalAlignment: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFY';
  verticalAlignment: 'TOP' | 'CENTER' | 'BOTTOM';
  color: string;
  /** Keep the dither off this object (plain threshold). App-only: not in .lbx.
   *  Unset means the kind's default — see `isDitherProtected`. */
  noDither?: boolean;
}

export interface LabelRectData {
  kind: 'rect';
  rounded: boolean;
  roundness: number;
  strokeStyle: string;
  strokeWidth: number;
  fillColor: string | null;
  /** Keep the dither off this object (plain threshold). App-only: not in .lbx.
   *  Unset means the kind's default — see `isDitherProtected`. */
  noDither?: boolean;
  /** Draw the stroke a whole number of printer dots wide. App-only. */
  snapStroke?: boolean;
}

export interface LabelLineData {
  kind: 'line';
  strokeStyle: string;
  strokeWidth: number;
  /** True: the line runs top-left → bottom-right of its pose box; false: bottom-left → top-right. */
  descending: boolean;
  /** Keep the dither off this object (plain threshold). App-only: not in .lbx.
   *  Unset means the kind's default — see `isDitherProtected`. */
  noDither?: boolean;
  /** Draw the stroke a whole number of printer dots wide. App-only. */
  snapStroke?: boolean;
}

export interface LabelImageData {
  kind: 'image';
  /** Base64-encoded image data */
  src: string;
  originalName: string;
  mimeType: string;
  /** Keep the dither off this object (plain threshold). App-only: not in .lbx.
   *  Unset means the kind's default — see `isDitherProtected`. */
  noDither?: boolean;
}

/**
 * Mirrors bil-lbx's BarcodeObject minus `type`/`position` — those live in the
 * node's kind and pose. Kept field-for-field so import/export is a rename
 * rather than a lossy projection.
 *
 * .lbx stores barcodes semantically (protocol + payload + parameters, never a
 * raster), so `src/barcode/` encodes them for display and print.
 */
export interface LabelBarcodeData {
  kind: 'barcode';
  protocol: BarcodeProtocol;
  data: string;
  /** Narrow-module width in pt as the file recorded it. Geometry uses the pose
   *  instead — this is re-derived from the pose on export. */
  barWidth: number;
  /** Narrow:wide ratio for the symbologies that have one, e.g. "1:3". */
  barRatio: string;
  humanReadable: boolean;
  humanReadableAlignment: 'LEFT' | 'CENTER' | 'RIGHT';
  checkDigit: boolean;
  zeroFill: boolean;
  /** Mask the label under the symbol and its quiet zone, so nothing prints
   *  into a space a scanner would read as light. */
  opaqueBackground: boolean;
  qrCode?: { model?: number; eccLevel?: QrEccLevel; cellSize?: number; version?: string };
  dataMatrix?: { model?: 'square' | 'rectangle'; cellSize?: number; macro?: string; fnc01?: boolean; joint?: number };
  pdf417?: { model?: string; width?: number; aspect?: number; row?: string; column?: string; eccLevel?: string; joint?: number };
}

export type LabelNodeData =
  | LabelTextData
  | LabelRectData
  | LabelLineData
  | LabelImageData
  | LabelBarcodeData;

export type LabelLayer = 'objects';

export interface LabelPose {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A scene node carrying this app's data. Lives here rather than in App.tsx
 *  so the renderer and its tests can name it without importing the app. */
export type LabelNode = SceneNode<LabelNodeData, LabelLayer, LabelPose>;

/**
 * Standard tape sizes. `width` is the tape's full width in pt (the paper height
 * in the scene); the displayed height is the label length.
 *
 * `widthMm` is the same tape in millimetres — the unit obwat's media lookup is
 * keyed by. It's carried explicitly rather than parsed back out of the key,
 * because the key is a display string and not every tape P-touch supports has
 * a whole number of millimetres in it: bil-lbx carries a 3.5mm tape, which
 * `parseInt` reads as 3 and which obwat then answers with a computed media
 * spec for a tape that doesn't exist. Nothing throws; the label just prints
 * at the wrong width.
 */
export const TAPE_SIZES = {
  '6mm': { width: 17, widthMm: 6, displayName: '6mm' },
  '9mm': { width: 25.5, widthMm: 9, displayName: '9mm' },
  '12mm': { width: 33.6, widthMm: 12, displayName: '12mm' },
  '18mm': { width: 51, widthMm: 18, displayName: '18mm' },
  '24mm': { width: 68, widthMm: 24, displayName: '24mm' },
  '36mm': { width: 102, widthMm: 36, displayName: '36mm' },
} as const;

export type TapeSize = keyof typeof TAPE_SIZES;

/** Tape width in millimetres — what obwat's `media()` and `profile()` want. */
export function tapeWidthMm(size: TapeSize): number {
  return TAPE_SIZES[size].widthMm;
}

export const DEFAULT_TAPE: TapeSize = '12mm';
export const DEFAULT_LABEL_LENGTH = 200; // pt, for fixed-length labels

/** The least a line's box measures either way, so a flat one can still be
 *  picked. A box no taller (or wider) holds a line straight along its middle. */
export const MIN_LINE_BOX_PT = 0.5;

/** The box and direction that stand for a line from `a` to `b`. */
export function lineBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
): { pose: LabelPose; descending: boolean } {
  const width = Math.max(Math.abs(b.x - a.x), MIN_LINE_BOX_PT);
  const height = Math.max(Math.abs(b.y - a.y), MIN_LINE_BOX_PT);
  return {
    pose: { x: (a.x + b.x - width) / 2, y: (a.y + b.y - height) / 2, width, height },
    descending: (b.x - a.x) * (b.y - a.y) >= 0,
  };
}

/** A level or upright line resized along itself: its free end, the one `anchor`
 *  doesn't hold, moved `by`. Null for any other line, or a drag from its side. */
export function straightLinePose(
  from: LabelPose,
  anchor: { x: 'min' | 'max' | 'free'; y: 'min' | 'max' | 'free' },
  by: { x: number; y: number },
): LabelPose | null {
  if (from.height <= MIN_LINE_BOX_PT && anchor.x !== 'free') {
    const [held, free] = anchor.x === 'min' ? [from.x, from.x + from.width] : [from.x + from.width, from.x];
    return { ...from, x: Math.min(held, free + by.x), width: Math.abs(free + by.x - held) };
  }
  if (from.width <= MIN_LINE_BOX_PT && anchor.y !== 'free') {
    const [held, free] = anchor.y === 'min' ? [from.y, from.y + from.height] : [from.y + from.height, from.y];
    return { ...from, y: Math.min(held, free + by.y), height: Math.abs(free + by.y - held) };
  }
  return null;
}

/** The two endpoints of a line within its pose box, honoring its diagonal direction. */
export function lineEndpoints(
  pose: { x: number; y: number; width: number; height: number },
  descending: boolean,
): [{ x: number; y: number }, { x: number; y: number }] {
  // Negative while a drag has carried a handle past the far edge.
  if (Math.abs(pose.height) <= MIN_LINE_BOX_PT) {
    const y = pose.y + pose.height / 2;
    return [{ x: pose.x, y }, { x: pose.x + pose.width, y }];
  }
  if (Math.abs(pose.width) <= MIN_LINE_BOX_PT) {
    const x = pose.x + pose.width / 2;
    return [{ x, y: pose.y }, { x, y: pose.y + pose.height }];
  }
  return descending
    ? [{ x: pose.x, y: pose.y }, { x: pose.x + pose.width, y: pose.y + pose.height }]
    : [{ x: pose.x, y: pose.y + pose.height }, { x: pose.x + pose.width, y: pose.y }];
}
