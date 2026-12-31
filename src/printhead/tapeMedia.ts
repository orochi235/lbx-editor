import { Printers, type MediaSpec } from 'obwat';
import { TAPE_SIZES, tapeWidthMm, type TapeSize } from '@/document/label';
import { printableBandPt } from './printableBand';

/** The resolution every print and dot-snapping decision is made at. */
export const PRINT_DPI = Printers.ptP710bt.dpi;

/** What the printer makes of a tape: its printable dots and resolution. */
export function mediaFor(tapeSize: TapeSize): MediaSpec {
  return Printers.ptP710bt.media(tapeWidthMm(tapeSize));
}

/** The strip of a tape the printhead can reach, in label points. */
export function printableBandFor(tapeSize: TapeSize): { y: number; height: number } {
  const { printableDots, dpi } = mediaFor(tapeSize);
  return printableBandPt({ tapeWidthPt: TAPE_SIZES[tapeSize].width, printableDots, dpi });
}
