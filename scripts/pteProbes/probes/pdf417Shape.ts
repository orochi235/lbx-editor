import { caption, round, type Node } from '../nodes';
import { advance, boxOf, place2d } from '../place';
import type { Probe } from '../probe';

/**
 * Same payload, two column counts we pinned ourselves. If P-touch honors the
 * pin the two symbols are visibly different shapes; if it re-runs its own
 * automatic layout they come back identical, and every PDF417 we export
 * reopens at a size we did not choose.
 */
export function pdf417Shape(): Probe {
  const nodes: Node[] = [caption({ x: 4, y: 10, width: 78, height: 34 }, '03 PDF417\ncolumn=2 then 4\nframe = symbol + 5pt')];
  const expect: string[] = [];
  let x = 88;
  for (const columns of [2, 4]) {
    const p = place2d(x, 1.0, {
      protocol: 'PDF417',
      data: 'PROBE-PDF417-SHAPE',
      pdf417: { column: String(columns), aspect: 3 },
    });
    const box = boxOf(p.pose, 1.0);
    nodes.push(p.node, p.ruler);
    expect.push(
      `column=${columns}: ${p.cols} modules wide x ${p.rows} rows — symbol ${round(p.pose.width)} x ${round(p.pose.height)}pt, ` +
        `object box ${box.width} x ${box.height}pt at x=${box.x}`,
    );
    x = advance(p.pose, box);
  }
  return {
    file: '03-pdf417-shape.lbx',
    question:
      'Does P-touch honor an explicit pdf417Style row/column, or re-run its own automatic layout? Two identical payloads, pinned to 2 and 4 data columns.',
    look: [
      'the two symbols must be different shapes — 13 rows then 7, so taller-and-narrower then shorter-and-wider — each centered in its frame with an even 5pt border',
      'if they come back identical, P-touch ignored the pin and picks its own layout, so exporting row/column buys nothing and the reopened size is not ours',
      'after Save As, read pdf417Style row/column/width/aspect back out',
    ],
    expect,
    nodes,
    length: x + 8,
  };
}
