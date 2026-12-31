import { caption, round, type Node } from '../nodes';
import { advance, boxOf, place2d } from '../place';
import type { Probe } from '../probe';

export function qrGeometry(): Probe {
  const nodes: Node[] = [caption({ x: 4, y: 10, width: 78, height: 34 }, '01 QR cell size\n1.0 / 1.2 / 1.6pt\nframe = symbol + 5pt')];
  const expect: string[] = [];
  let x = 88;
  for (const m of [1.0, 1.2, 1.6]) {
    const p = place2d(x, m, { protocol: 'QRCODE', data: 'PROBE-QR-GEOMETRY', qrCode: { eccLevel: '15%', version: 'auto' } });
    const box = boxOf(p.pose, m);
    nodes.push(p.node, p.ruler);
    expect.push(
      `cellSize=${m}: ${p.cols}x${p.cols} modules — symbol ${round(p.pose.width)}pt square, ` +
        `object box ${box.width}pt square at x=${box.x}, y=${box.y}`,
    );
    x = advance(p.pose, box);
  }
  return {
    file: '01-qr-geometry.lbx',
    question:
      'Does P-touch redraw a QR at the qrcodeStyle cellSize we export, and is its object box the symbol plus a flat 2 modules per side?',
    look: [
      'each QR should sit centered in its hairline frame with an even 5pt border all the way round',
      'a border thicker on one side than the other means the symbol is not the size we asked for',
      'the three should step 1.0 : 1.2 : 1.6 in size',
      'after Save As, compare objectStyle width against the box figures below',
    ],
    expect,
    nodes,
    length: x + 8,
  };
}
