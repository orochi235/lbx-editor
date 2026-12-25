export {
  encodeBarcode,
  parseRatio,
  type EncodeRequest,
} from './encode';
export { DRAWN_PROTOCOLS, symbologyOf, type Symbology } from './symbologies';
export {
  barcodeRects,
  barcodeBackgroundRect,
  barcodeModulePt,
  quietZonePt,
  HUMAN_READABLE_HEIGHT_PT,
  type Rect,
  barHeightPt,
} from './geometry';
export {
  barcodeModuleDots,
  moduleFitness,
  MIN_RENDERABLE_MODULE_DOTS,
  MIN_RELIABLE_MODULE_DOTS,
  type ModuleFitness,
} from './scannability';
export { horizontalQuiet, uniformQuiet } from './types';
export type {
  BarcodeSymbol,
  Symbol1D,
  Symbol2D,
  QuietZone,
  EncodeResult,
  EncodeFailure,
} from './types';
