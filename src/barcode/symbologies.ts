/**
 * What each symbology is: its name, its shape, and the options it takes. Every
 * panel, list, and message reads it here, and the type makes a protocol bil-lbx
 * adds fail to compile until it has an entry.
 */
import type { BarcodeProtocol } from 'bil-lbx';

export interface Symbology {
  /** The name a person knows it by. */
  label: string;
  /** 1D symbols have bars and can show their text under them; 2D have neither. */
  kind: '1d' | '2d';
  /** `encodeBarcode` can draw it; `encode.test.ts` pins this against the dispatcher. */
  drawn: boolean;
  /** It has a narrow:wide ratio. The others encode at a fixed one. */
  barRatio?: boolean;
  /** Its check digit is the user's choice, not the standard's. */
  checkDigit?: boolean;
  /** Its payload is a fixed-length number we can pad. */
  zeroFill?: boolean;
}

/** In the order the property panel offers them. */
const SYMBOLOGIES: Record<BarcodeProtocol, Symbology> = {
  CODE128: { label: 'Code 128', kind: '1d', drawn: true },
  'GS1-128': { label: 'GS1-128', kind: '1d', drawn: true },
  CODE39: { label: 'Code 39', kind: '1d', drawn: true, barRatio: true },
  ITF: { label: 'ITF (Interleaved 2 of 5)', kind: '1d', drawn: true, barRatio: true, checkDigit: true },
  CODABAR: { label: 'Codabar (NW-7)', kind: '1d', drawn: true, barRatio: true },
  EAN13: { label: 'EAN-13', kind: '1d', drawn: true, zeroFill: true },
  EAN8: { label: 'EAN-8', kind: '1d', drawn: true, zeroFill: true },
  UPCA: { label: 'UPC-A', kind: '1d', drawn: true, zeroFill: true },
  UPCE: { label: 'UPC-E', kind: '1d', drawn: true, zeroFill: true },
  QRCODE: { label: 'QR Code', kind: '2d', drawn: true },
  DATAMATRIX: { label: 'DataMatrix', kind: '2d', drawn: true },
  PDF417: { label: 'PDF417', kind: '2d', drawn: true },
  MAXICODE: { label: 'MaxiCode', kind: '2d', drawn: false },
  // Two names for one symbology: bil-lbx's, and the one P-touch stamps.
  GS1DATABAR: { label: 'GS1 DataBar', kind: '1d', drawn: false },
  RSS: { label: 'GS1 DataBar', kind: '1d', drawn: false },
};

/** The protocols `encodeBarcode` can draw. */
export const DRAWN_PROTOCOLS = (Object.keys(SYMBOLOGIES) as BarcodeProtocol[])
  .filter((protocol) => SYMBOLOGIES[protocol].drawn);

/** A protocol's symbology. A file can name one bil-lbx's types don't know; that
 *  one goes by the file's own name for it, and isn't drawn. */
export function symbologyOf(protocol: BarcodeProtocol): Symbology {
  return Object.hasOwn(SYMBOLOGIES, protocol)
    ? SYMBOLOGIES[protocol]
    : { label: protocol, kind: '1d', drawn: false };
}
