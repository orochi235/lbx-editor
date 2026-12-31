import { barHeightPt, barcodeModuleDots, moduleFitness, type BarcodeSymbol, type EncodeFailure } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import { dotPt } from '@/printhead/dotSnap';
import type { LabelBarcodeData, LabelPose } from '@/document/label';

/**
 * What the printhead makes of a barcode at its size: it has no symbol to draw,
 * its modules are too fine to render or its text leaves no room for bars, they are fine enough that a scanner may
 * struggle, or it is good.
 */
export type BarcodePrintability =
  | { state: 'unencodable'; failure: EncodeFailure }
  | { state: 'unrenderable' | 'barless' | 'marginal' | 'ok'; symbol: BarcodeSymbol; moduleDots: number };

/** The answer the canvas callout, the property panel, and the print block share. */
export function barcodePrintabilityAt(
  data: LabelBarcodeData,
  pose: LabelPose,
  dpi: number,
): BarcodePrintability {
  const symbol = barcodeSymbolOf(data);
  if (!symbol.ok) return { state: 'unencodable', failure: symbol };
  const moduleDots = barcodeModuleDots(symbol, pose, dpi);
  const barless = symbol.kind === '1d' && barHeightPt(pose.height, data.humanReadable) < dotPt(dpi);
  return { state: barless ? 'barless' : moduleFitness(moduleDots), symbol, moduleDots };
}
