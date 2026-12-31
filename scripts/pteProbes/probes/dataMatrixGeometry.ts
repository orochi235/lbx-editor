import { caption, round, type Node } from '../nodes';
import { advance, boxOf, place2d } from '../place';
import type { Probe } from '../probe';

export function dataMatrixGeometry(): Probe {
  const nodes: Node[] = [caption({ x: 4, y: 10, width: 78, height: 34 }, '02 DataMatrix\ncell 1.4 / 2.0 / 2.4pt\nframe = symbol + 5pt')];
  const expect: string[] = [];
  let x = 88;
  for (const m of [1.4, 2.0, 2.4]) {
    const p = place2d(x, m, { protocol: 'DATAMATRIX', data: 'PROBE-DM', dataMatrix: { model: 'square' } });
    const box = boxOf(p.pose, m);
    nodes.push(p.node, p.ruler);
    expect.push(
      `cellSize=${m}: ${p.cols}x${p.cols} modules — symbol ${round(p.pose.width)}pt square, ` +
        `object box ${box.width}pt square at x=${box.x}, y=${box.y}`,
    );
    x = advance(p.pose, box);
  }
  return {
    file: '02-datamatrix-geometry.lbx',
    question:
      'The same question for DataMatrix, whose cell size lives in barcode:datamatrixStyle — an element bil-lbx only learned to write in 0.3.0, so nothing has ever read one back from P-touch after we wrote it.',
    look: [
      'each symbol should sit centered in its hairline frame with an even 5pt border all the way round',
      'a symbol drawn 33% larger — the frame gone or overrun on a 12-module symbol — would mean P-touch reads the box as symbol-plus-quiet-zone where we wrote symbol-only',
    ],
    expect,
    nodes,
    length: x + 8,
  };
}
