/**
 * Every setting the editor keeps, declared once. The Preferences dialog, the
 * sidebar panels, and storage all read a setting's name, help, default, and
 * choices here.
 */
import { pref } from '@weasel-js/prefs';
import type { DitherAlgorithm } from 'obwat';

/** Typed by obwat's own list, so an algorithm it adds needs a name here. */
const DITHER_NAMES: Record<DitherAlgorithm, string> = {
  threshold: 'None (threshold)',
  'floyd-steinberg': 'Floyd–Steinberg',
  atkinson: 'Atkinson',
  bayer: 'Bayer',
};
const DITHER_OPTIONS = (Object.keys(DITHER_NAMES) as DitherAlgorithm[])
  .map((value) => ({ value, label: DITHER_NAMES[value] }));

export const PREFS_SCHEMA = pref.group('Preferences', {
  printing: pref.group('Printing', {
    autoCut: pref.boolean('Auto cut', true, {
      description: 'Cut the tape automatically after printing',
    }),
    printPreview: pref.boolean('Print preview', false, {
      description:
        'Show the label as the printer will render it: dithered black-and-white dots at print resolution',
    }),
    preflightChecks: pref.boolean('Pre-print checks', true, {
      description:
        'Stop a print that would waste tape — a barcode too small to render, or a tape ' +
        'size that disagrees with the loaded cassette. Turn off to print anyway; the ' +
        'printer stays the final authority either way.',
    }),
    // One setting for the preview and the print job, so what you see is what
    // the head lays down.
    dithering: pref.enum('Dithering', 'threshold', DITHER_OPTIONS, {
      description:
        "How colors and grays quantize to the printer's black dots — applies to the preview and the printed label alike",
    }),
  }),
  canvas: pref.group('Canvas', {
    cassetteColors: pref.boolean('Cassette colors', true, {
      description: "Preview the loaded cassette's tape and ink colors on the canvas (print is unaffected)",
    }),
    documentWarnings: pref.boolean('Document warnings', true, {
      description:
        'Point out objects that will not print correctly — barcodes too small to scan, ' +
        'or anything overhanging the printable area. Printing still blocks on problems it cannot render.',
    }),
    marginGuides: pref.boolean('Printable margins', false, {
      description: 'Draw dashed lines at the top and bottom of the band the printhead can reach',
    }),
  }),
});

/** Prepended to a setting's path to make its `localStorage` key. */
export const PREFS_PREFIX = 'lbx-editor.prefs.';
