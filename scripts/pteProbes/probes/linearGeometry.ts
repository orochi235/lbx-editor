import { caption, round, type Node } from '../nodes';
import { advance, boxOf, place1d } from '../place';
import type { Probe } from '../probe';

export function linearGeometry(): Probe {
  const nodes: Node[] = [caption({ x: 4, y: 14, width: 78, height: 28 }, '04 1D object box\nframe = bars + 5pt')];
  const expect: string[] = [];
  let x = 88;

  const c128 = place1d(x, 30, 1.0, { protocol: 'CODE128', data: 'PROBE128' });
  nodes.push(c128.node, c128.ruler);
  expect.push(`CODE128 "PROBE128": ${c128.modules} modules at barWidth=1.0 — box ${round(c128.pose.width)}pt wide`);
  x = advance(c128.pose, boxOf(c128.pose, 1.0));

  // EAN13 asks for an asymmetric quiet zone (11 left, 7 right) and used to bake
  // 9 modules into its own width, drawing ~19% narrow. This is the one
  // direction the unit tests cannot see.
  const ean = place1d(x, 30, 1.0, { protocol: 'EAN13', data: '400638133393' });
  nodes.push(ean.node, ean.ruler);
  expect.push(`EAN13 "400638133393": ${ean.modules} modules at barWidth=1.0 — box ${round(ean.pose.width)}pt wide`);
  x = advance(ean.pose, boxOf(ean.pose, 1.0));

  return {
    file: '04-1d-geometry.lbx',
    question:
      'Under the margin="false" we always write, is P-touch\'s object box the bars alone — no quiet zone — and does it redraw at the barWidth we export?',
    look: [
      'the bars should sit centered in the hairline frame with an even 5pt border on all four sides',
      'a wider border than 5pt means the box includes a quiet zone and every 1D barcode we write is drawn narrow',
      'EAN13 is the one to watch: its quiet zone is asymmetric (11 modules left, 7 right), so a box that includes it is off-center as well as narrow — unequal left and right borders',
    ],
    expect,
    nodes,
    length: x + 8,
  };
}
