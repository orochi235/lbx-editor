/**
 * What stops a print before tape is spent: the wrong cassette, which makes the
 * printer blink red and reply with a generic error, and a barcode that would
 * come out as a box or a smear.
 */
import { barcodePrintabilityAt } from '@/checks/barcodePrintability';
import type { LabelNodeData, LabelPose } from '@/document/label';

/**
 * Alert copy for a tape mismatch, or null when there's nothing to block on —
 * widths match, or the loaded width is unknown (printer asleep / status
 * carried no usable width), in which case the print proceeds and the printer
 * remains the authority.
 */
export function tapeMismatchMessage(labelMm: number, loadedMm: number | null): string | null {
  if (!loadedMm || loadedMm === labelMm) return null;
  return (
    `This label is set up for ${labelMm}mm tape, but the printer has ` +
    `${loadedMm}mm tape loaded. Switch the label's tape size to ${loadedMm}mm ` +
    `or swap the cassette, then print again.`
  );
}

/**
 * Alert copy when the label carries barcodes this editor can't encode — an
 * unsupported symbology, or a payload that doesn't fit the one chosen. They
 * draw as placeholder boxes, so printing would put a blank rectangle on the
 * tape where bars belong. Block the job instead.
 */
export function unrenderableBarcodeMessage(count: number): string | null {
  if (count <= 0) return null;
  const noun = count === 1 ? '1 barcode' : `${count} barcodes`;
  return (
    `This label has ${noun} the editor can't draw — either an unsupported ` +
    `symbology or a payload that doesn't encode. They'd print as empty boxes. ` +
    `Fix or remove them, then print again.`
  );
}

/**
 * Alert copy when a barcode is scaled below one printer dot per module. The
 * canvas draws it crisply at any size, so this failure is invisible until it's
 * on tape: the bars have no whole dot of their own and print as a smear.
 *
 * Only the physically impossible case blocks. Merely small barcodes — under
 * scanner minimums but still renderable — are flagged in the property panel
 * instead, where the size can actually be changed.
 */
export function undersizedBarcodeMessage(count: number): string | null {
  if (count <= 0) return null;
  const noun = count === 1 ? '1 barcode' : `${count} barcodes`;
  return (
    `This label has ${noun} scaled too small to print — the bars are smaller ` +
    `than a single printer dot, so they'd merge into a smear or not appear at ` +
    `all. Make them larger, then print again.`
  );
}

/** Why the label's barcodes can't print, or null when they all can. */
export function barcodeProblemIn(
  nodes: Iterable<{ data: LabelNodeData; pose: LabelPose }>,
  dpi: number,
): string | null {
  let unencodable = 0;
  let undersized = 0;
  for (const { data, pose } of nodes) {
    if (data.kind !== 'barcode') continue;
    const { state } = barcodePrintabilityAt(data, pose, dpi);
    if (state === 'unencodable') unencodable++;
    else if (state === 'unrenderable' || state === 'barless') undersized++;
  }
  return unrenderableBarcodeMessage(unencodable) ?? undersizedBarcodeMessage(undersized);
}
