import { Printers, type MediaSpec } from 'obwat';
import { tapeWidthMm, type TapeSize } from '@/document/label';

/** The resolution every print and dot-snapping decision is made at. */
export const PRINT_DPI = Printers.ptP710bt.dpi;

/** What the printer makes of a tape: its printable dots and resolution. */
export function mediaFor(tapeSize: TapeSize): MediaSpec {
  return Printers.ptP710bt.media(tapeWidthMm(tapeSize));
}
