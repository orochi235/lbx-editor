/**
 * Which parts of the label the dither must leave alone.
 *
 * Dithering is for tone — a photograph has more shades than a thermal head has
 * dots, and trading them for a pattern is the whole point. A barcode has no
 * tone: its geometry *is* the payload, and every dithering algorithm damages
 * it. Error diffusion carries a bar edge's quantization error into the bar
 * beside it; an ordered matrix resolves the same edge black on one row and
 * white on the next, so the bars come out ragged and row-dependent.
 *
 * obwat takes plain rectangles and asks nothing about what's in them
 * (`DitherOptions.protect`). Deciding which objects can't survive a dither is
 * ours: today that's barcodes, and adding hairline rules or small type later
 * is a matter of what this collects.
 *
 * Pure: nodes and geometry in, dot-space rectangles out.
 */
import type { PixelRect } from 'obwat';
import { barcodeBackgroundRect } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import type { LabelNodeData, LabelPose } from '@/document/label';

interface ProtectableNode {
  pose: LabelPose;
  data: LabelNodeData;
}

interface RenderGeometry {
  /** Printhead-reachable band in pt, from `printableBandPt`. */
  band: { y: number };
  dpi: number;
}

/**
 * Regions the dither must render at plain threshold, in the dither's own pixel
 * space: dots along the tape, measured from the top of the printable band —
 * the same origin and scale `labelRenderPlan` renders with.
 *
 * Each barcode's region is `barcodeBackgroundRect` — its pose plus its quiet
 * zone, the rectangle the barcode paints its opaque background over when that
 * is on. Protection doesn't depend on the flag: the bars need threshold
 * quantization whether or not anything was masked underneath them. The
 * pose includes the human-readable text below the bars, which is small type
 * that gains nothing from a dither either, and the quiet zone keeps the
 * diffuser from dropping a speck into the blank margin a scanner reads as the
 * symbol's edge. Barcodes that don't encode draw as a placeholder box and are
 * skipped — there's no symbol whose geometry needs preserving.
 */
export function protectedRegions(
  nodes: Iterable<ProtectableNode>,
  geometry: RenderGeometry,
): PixelRect[] {
  const scale = geometry.dpi / 72;
  const regions: PixelRect[] = [];
  for (const node of nodes) {
    for (const rect of protectedRects(node)) {
      regions.push({
        x: rect.x * scale,
        y: (rect.y - geometry.band.y) * scale,
        width: rect.width * scale,
        height: rect.height * scale,
      });
    }
  }
  return regions;
}

/** Whether the dither leaves this node alone. Barcodes always; images never
 *  by default, since tone is what dithering is for; everything else unless
 *  turned off. */
export function isDitherProtected(data: LabelNodeData): boolean {
  if (data.kind === 'barcode') return true;
  return data.noDither ?? data.kind !== 'image';
}

/** An unfilled rectangle's stroke, without what it frames: a photo inside
 *  still needs the dither. Rounded corners turn in from the edges, so each
 *  takes the square its curve fits in. */
function frameRects(outer: LabelPose, stroke: number, radius: number): LabelPose[] {
  const { x, y, width, height } = outer;
  const right = x + width;
  const bottom = y + height;
  const corner = Math.min(radius + stroke / 2, width / 2, height / 2);
  return [
    { x, y, width, height: stroke },
    { x, y: bottom - stroke, width, height: stroke },
    { x, y, width: stroke, height },
    { x: right - stroke, y, width: stroke, height },
    ...(radius > 0
      ? [x, right - corner].flatMap((left) =>
          [y, bottom - corner].map((top) => ({ x: left, y: top, width: corner, height: corner })))
      : []),
  ];
}

function protectedRects(node: ProtectableNode): LabelPose[] {
  const { data, pose } = node;
  if (data.kind === 'barcode') {
    const symbol = barcodeSymbolOf(data);
    // The same rectangle the barcode *would* draw its background over — the
    // region is protected either way, since the bars need plain threshold
    // whether or not anything was masked under them.
    return symbol.ok ? [barcodeBackgroundRect(symbol, pose)] : [];
  }
  if (!isDitherProtected(data)) return [];
  // A stroke is centered on the pose edge, so half of it lies outside.
  const half = data.kind === 'rect' || data.kind === 'line' ? data.strokeWidth / 2 : 0;
  const outer = {
    x: pose.x - half,
    y: pose.y - half,
    width: pose.width + 2 * half,
    height: pose.height + 2 * half,
  };
  if (data.kind !== 'rect' || data.fillColor) return [outer];
  return data.strokeWidth > 0 ? frameRects(outer, data.strokeWidth, data.rounded ? data.roundness : 0) : [];
}
