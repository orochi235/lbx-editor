import { BAND_MID, caption, inkBand, type Node } from '../nodes';
import { place1d } from '../place';
import type { Probe } from '../probe';

/**
 * The one thing lbxExport.ts admits it is guessing about. Both barcodes sit
 * on solid ink: if the brush means anything, one survives and one is
 * swallowed.
 */
export function barcodeBrush(): Probe {
  const left = place1d(100, 24, 1.0, { protocol: 'CODE128', data: 'BRUSH-ON', opaqueBackground: true });
  const right = place1d(100 + left.pose.width + 26, 24, 1.0, {
    protocol: 'CODE128',
    data: 'BRUSHOFF',
    opaqueBackground: false,
  });
  const bandEnd = right.pose.x + right.pose.width + 12;
  const nodes: Node[] = [
    caption({ x: 4, y: 14, width: 82, height: 28 }, '05 barcode brush\nleft SOLID, right NULL'),
    inkBand(90, bandEnd - 90, BAND_MID, 40),
    left.node,
    right.node,
  ];
  return {
    file: '05-barcode-brush.lbx',
    question:
      'Does P-touch honor pt:brush on a barcode? Both sit on a 40pt band of solid ink; the left exports brush style="SOLID" white, the right style="NULL".',
    look: [
      'if the brush is honored: the left barcode sits in a white field and is readable, the right is invisible against the black',
      'if it is ignored one way: both are readable — P-touch draws barcodes opaque regardless, which is what we assumed of its own files',
      'if it is ignored the other way: both are invisible, and the opaque-background feature does not survive export at all',
      'after Save As, check whether the two barcodes still carry different brush styles',
    ],
    expect: [
      'left "BRUSH-ON" exports brush style="SOLID" color="#FFFFFF"',
      'right "BRUSHOFF" exports brush style="NULL"',
      'note: this does round-trip through our own import — a file stamped generator="bil-lbx" has its brush trusted, so the right barcode reopens here transparent. (The comment in lbxExport.ts claiming import always yields opaque is stale.) The open question is only what P-touch does.',
    ],
    nodes,
    length: bandEnd + 8,
  };
}
