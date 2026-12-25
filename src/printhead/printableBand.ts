/** The printable band's height and top offset in points: `printableDots` at
 *  `dpi`, centered in the full tape width. The printhead can't reach the
 *  tape's outer edges, so this is the only strip that prints. */
export function printableBandPt({ tapeWidthPt, printableDots, dpi }: {
  tapeWidthPt: number;
  printableDots: number;
  dpi: number;
}): { y: number; height: number } {
  const height = printableDots * (72 / dpi);
  return { y: (tapeWidthPt - height) / 2, height };
}
