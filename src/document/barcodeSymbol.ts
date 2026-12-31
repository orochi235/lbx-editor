/**
 * The one place a barcode node becomes a symbol. The canvas, the exporter, the
 * document checks, and the print job all read the same node and must agree on
 * the result, so they share this rather than each naming the fields they pass.
 */
import { encodeBarcode, type EncodeRequest, type EncodeResult } from '@/barcode';
import type { LabelBarcodeData } from './label';

function requestFor(data: LabelBarcodeData): EncodeRequest {
  return {
    protocol: data.protocol,
    data: data.data,
    checkDigit: data.checkDigit,
    zeroFill: data.zeroFill,
    barRatio: data.barRatio,
    ...(data.qrCode
      ? {
          qrCode: {
            ...(data.qrCode.eccLevel !== undefined ? { eccLevel: data.qrCode.eccLevel } : {}),
            ...(data.qrCode.version !== undefined ? { version: data.qrCode.version } : {}),
          },
        }
      : {}),
    ...(data.dataMatrix
      ? {
          dataMatrix: {
            ...(data.dataMatrix.model !== undefined ? { model: data.dataMatrix.model } : {}),
            ...(data.dataMatrix.cellSize !== undefined
              ? { cellSize: data.dataMatrix.cellSize }
              : {}),
          },
        }
      : {}),
    ...(data.pdf417
      ? {
          pdf417: {
            ...(data.pdf417.row !== undefined ? { row: data.pdf417.row } : {}),
            ...(data.pdf417.column !== undefined ? { column: data.pdf417.column } : {}),
            ...(data.pdf417.eccLevel !== undefined ? { eccLevel: data.pdf417.eccLevel } : {}),
            ...(data.pdf417.aspect !== undefined ? { aspect: data.pdf417.aspect } : {}),
          },
        }
      : {}),
  };
}

/** The symbol a barcode node draws, or why it has none. */
export function barcodeSymbolOf(data: LabelBarcodeData): EncodeResult {
  return encodeBarcode(requestFor(data));
}
