/**
 * A barcode as .lbx states it.
 *
 * The pose is authoritative for us; P-touch redraws a barcode from a module
 * width recorded under a *different attribute per symbology* — barWidth for 1D,
 * qrcodeStyle cellSize, datamatrixStyle cellSize, pdf417Style width. Restate the
 * pose in whichever one applies so the two agree on the drawn size. Sending it
 * to the wrong one is worse than sending nothing: bil-lbx writes a style element
 * only for the matching protocol, so a cellSize on a PDF417 is dropped on the
 * floor and the symbol reopens at whatever size the reader invents.
 *
 * A payload that doesn't encode keeps the imported values — nothing better to
 * say.
 */
import type { LabelObject as LbxObject } from 'bil-lbx';
import { barcodeModulePt, type Symbol2D } from '@/barcode';
import { boxFromSymbolPose } from '@/barcode/poseBox';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import type { LabelBarcodeData, LabelPose } from '@/document/label';

type LbxBarcode = Extract<LbxObject, { type: 'barcode' }>;

/** A 2D symbol as drawn, and the size of one of its modules. */
interface Drawn2D {
  symbol: Symbol2D;
  cellPt: number;
}

/**
 * The data column count behind a PDF417's module width, or undefined if that
 * width isn't one a PDF417 can have. Inverts
 * `moduleWidth = 17 * (columns + 4) + 1` — 17 modules per column plus a start
 * pattern, two row indicators and an 18-module stop.
 */
function pdf417ColumnsFor(cols: number): number | undefined {
  const columns = (cols - 1) / 17 - 4;
  return Number.isInteger(columns) && columns >= 1 ? columns : undefined;
}

/** The style element P-touch reads this symbology's size from. A 1D barcode has
 *  none: its size is `barWidth`. */
function styleOf(
  data: LabelBarcodeData,
  drawn: Drawn2D | null,
): Pick<LbxBarcode, 'qrCode' | 'dataMatrix' | 'pdf417'> {
  switch (data.protocol) {
    case 'QRCODE': {
      const qrCode = drawn ? { ...data.qrCode, cellSize: drawn.cellPt } : data.qrCode;
      return qrCode ? { qrCode } : {};
    }
    case 'DATAMATRIX': {
      // `model: 'square'` states what we drew rather than what was asked for:
      // `encodeDataMatrix` builds square symbols only, and .lbx has no field
      // for a rectangular one to have come from.
      const dataMatrix = drawn
        ? { ...data.dataMatrix, model: 'square' as const, cellSize: drawn.cellPt }
        : data.dataMatrix;
      return dataMatrix ? { dataMatrix } : {};
    }
    case 'PDF417': {
      const pdf417 = (drawn && pdf417AsDrawn(data, drawn)) ?? data.pdf417;
      return pdf417 ? { pdf417 } : {};
    }
    default:
      return {};
  }
}

/**
 * The layout we drew rather than "auto": P-touch's own choice isn't ours — 7
 * rows against bwip-js's 21 for the same payload — and an "auto" invites it to
 * redraw the symbol a different size. The column count can only come out
 * fractional if `pdf417ColumnsFor`'s identity ever stops holding, and then there
 * is no honest count to state, so the shape is left however it came in.
 */
function pdf417AsDrawn(data: LabelBarcodeData, { symbol, cellPt }: Drawn2D): LbxBarcode['pdf417'] | null {
  const columns = pdf417ColumnsFor(symbol.cols);
  if (columns === undefined) return null;
  return {
    ...data.pdf417,
    model: 'standard',
    width: cellPt,
    aspect: symbol.rowHeightModules,
    row: String(symbol.rows),
    column: String(columns),
    // The level we landed on isn't reported back — `Symbol2D` is a module grid —
    // so anything but the file's own answer would be a guess. Safe to leave: the
    // drawn size is fixed by the row, column, width and aspect beside it, and the
    // level moves only the boundary between padding and error correction inside a
    // matrix those four already decided.
    eccLevel: data.pdf417?.eccLevel ?? 'auto',
  };
}

export function barcodeToLbx(data: LabelBarcodeData, pose: LabelPose): LbxBarcode {
  const symbol = barcodeSymbolOf(data);
  const modulePt = symbol.ok ? barcodeModulePt(symbol, pose) : null;
  const drawn = symbol.ok && symbol.kind === '2d' && modulePt !== null
    ? { symbol, cellPt: modulePt }
    : null;

  return {
    type: 'barcode',
    // P-touch's 2D object box is the symbol plus a flat 2 modules per side;
    // import strips them, so export has to put them back or a file round-trips
    // 4 modules smaller than it arrived. 1D boxes are the bars alone under the
    // `margin="false"` we write, so they go out as-is.
    position: drawn
      ? boxFromSymbolPose(pose, drawn.cellPt)
      : { x: pose.x, y: pose.y, width: pose.width, height: pose.height },
    protocol: data.protocol,
    data: data.data,
    barWidth: symbol.ok && symbol.kind === '1d' && modulePt !== null ? modulePt : data.barWidth,
    barRatio: data.barRatio,
    humanReadable: data.humanReadable,
    humanReadableAlignment: data.humanReadableAlignment,
    checkDigit: data.checkDigit,
    zeroFill: data.zeroFill,
    // P-touch may or may not honor a brush on a barcode — unverified;
    // `pte-probes/05-barcode-brush.lbx` is the file that asks. Written
    // faithfully either way so the file states what we drew.
    // It does survive our own reimport, even though bil-lbx collapses a
    // NULL brush to undefined: `fileMeansItsBrush` reads undefined as
    // "off" in a file we stamped, so only a P-touch file loses the
    // distinction — and there it never carried one.
    brush: data.opaqueBackground
      ? { style: 'SOLID' as const, color: '#FFFFFF' }
      : { style: 'NULL' as const },
    ...styleOf(data, drawn),
  };
}
