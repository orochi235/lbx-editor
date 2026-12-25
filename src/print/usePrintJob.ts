import { useCallback, useRef, useState, type RefObject } from 'react';
import type { Scene } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import { rgbaToRaster, type BrotherPrinter, type DitherAlgorithm } from 'obwat';
import { tapeWidthMm, type LabelLayer, type LabelNodeData, type LabelPose, type TapeSize } from '@/document/label';
import { sliceRasterAtCuts } from '@/document/cutMarks';
import { PRINT_DPI } from '@/printhead/tapeMedia';
import { renderForPrint } from './printRender';
import { registerFonts, canvasFontsInUse } from '@/fonts/fonts';
import { barcodeProblemIn, tapeMismatchMessage } from './printPreflight';
import { sendJob } from './sendJob';

interface PrintJobArgs {
  printerRef: RefObject<BrotherPrinter | null>;
  scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
  tapeSize: TapeSize;
  labelLength: number;
  paperHeight: number;
  autoCut: boolean;
  ditherAlgorithm: DitherAlgorithm;
  cutMarks: number[];
  preflightChecks: boolean;
  /** A barcode preflight refused the job. */
  onBlocked: () => void;
}

/** The Print button: preflight, render, and send — and the UX policy around
 *  a printer that is asleep, never granted, or loaded with the wrong tape. */
export function usePrintJob({
  printerRef, scene, tapeSize, labelLength, paperHeight, autoCut, ditherAlgorithm, cutMarks,
  preflightChecks, onBlocked,
}: PrintJobArgs) {
  const [printing, setPrinting] = useState(false);
  const printingRef = useRef(false);

  const handlePrint = useCallback(async () => {
    if (printingRef.current) return;
    const printer = printerRef.current;
    if (!printer) return;
    const widthMm = tapeWidthMm(tapeSize);
    if (!('usb' in navigator) && !('serial' in navigator)) {
      toast.danger('Printing not supported here', {
        description: 'This browser has neither WebUSB nor Web Serial. Use Chrome or Edge.',
      });
      return;
    }
    if (preflightChecks && scene.nodes.size === 0) {
      toast.info('Nothing to print', { description: 'Add something to the label first.' });
      return;
    }
    // Preflight before touching the printer. Skipped wholesale when pre-print
    // checks are off — the user has said they want the job sent regardless, and
    // the printer remains the authority.
    const barcodeProblem = preflightChecks
      ? barcodeProblemIn(scene.nodes.values(), PRINT_DPI)
      : null;
    if (barcodeProblem) {
      onBlocked();
      toast.danger('Print blocked', { description: barcodeProblem });
      return;
    }

    setPrinting(true);
    printingRef.current = true;
    // The printer tells us what tape it's holding, so a mismatched job (printer
    // blinks red, generic error reply) is caught before it's sent. Unknown
    // media (asleep printer, no usable width in the reply) proceeds — the
    // printer stays the authority.
    const tapeMatches = async () => {
      const loaded = await printer.queryMedia();
      const mismatch = preflightChecks
        ? tapeMismatchMessage(widthMm, loaded?.tapeWidthMm ?? null)
        : null;
      if (mismatch) toast.danger('Tape size mismatch', { description: mismatch });
      return !mismatch;
    };
    try {
      if (!(await tapeMatches())) return;
      // Text needs its MSDF atlases registered before renderLabelToRgba draws
      // it; registerFonts() is idempotent so this is a no-op once settled.
      await registerFonts();
      const machineFamilies: string[] = [];
      for (const [, node] of scene.nodes) {
        if (node.data.kind === 'text') machineFamilies.push(node.data.fontFamily);
      }
      const machineFonts = canvasFontsInUse(machineFamilies);
      if (preflightChecks && machineFonts.length > 0) {
        toast.info('Using fonts from this machine', {
          description:
            `${machineFonts.join(', ')} — this label prints correctly here, but machines ` +
            'without those fonts will substitute.',
        });
      }
      const { media, rgba, protect } = renderForPrint({
        scene, tapeSize, labelLengthPt: labelLength, tapeWidthPt: paperHeight,
      });
      const raster = rgbaToRaster(rgba, media, { algorithm: ditherAlgorithm, protect });
      // Cut marks slice the job into pages; the cutter fires between pages
      // (with auto-cut on), printing the document as a strip of labels.
      const job = sliceRasterAtCuts(raster, cutMarks, media.dpi);
      await sendJob(printer, tapeMatches, job, { tapeWidthMm: widthMm, autoCut, marginDots: 0 });
    } catch (err) {
      // Dismissing the device/port picker is a normal cancel, not a failure.
      if (err instanceof DOMException && err.name === 'NotFoundError') return;
      toast.danger('Print failed', { description: (err as Error).message });
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  }, [printerRef, tapeSize, scene, labelLength, paperHeight, autoCut, ditherAlgorithm, cutMarks, preflightChecks, onBlocked]);

  return { printing, handlePrint };
}
