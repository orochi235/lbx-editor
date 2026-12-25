import { BAND_MID, barcode, caption, type Node } from '../nodes';
import type { Probe } from '../probe';

/**
 * We cannot encode GS1 DataBar and have never had a sample to measure it
 * against. This asks the question the cheap way: bil-lbx writes no
 * barcode:rssStyle, so if P-touch opens the file anyway and saves it back,
 * its own rssStyle comes back and becomes the oracle we lack. If it refuses,
 * only this file is lost.
 */
export function rssDataBar(): Probe {
  const nodes: Node[] = [
    caption({ x: 4, y: 10, width: 170, height: 24 }, '07 GS1 DataBar (RSS) — no rssStyle written'),
    barcode({ x: 20, y: BAND_MID - 15, width: 96, height: 30 }, { protocol: 'RSS', data: '0112345678901231' }),
  ];
  return {
    file: '07-rss-databar.lbx',
    question:
      'Will P-touch open a barcode:barcodeStyle with protocol="RSS" and no barcode:rssStyle beside it — and if so, what does it write back?',
    look: [
      'this one may simply fail to open, which is itself an answer',
      'if it opens, Save As and the resulting barcode:rssStyle tells us the variant names and attributes bil-lbx does not model yet',
    ],
    expect: ['no barcode:rssStyle in the file we wrote; P-touch supplies its own defaults or refuses'],
    nodes,
    length: 200,
  };
}
