import { BAND_MID, caption, type Node } from '../nodes';
import { place1d } from '../place';
import type { Probe } from '../probe';

/**
 * Under autoLength, style:paper carries P-touch's 1000mm ceiling and the real
 * extent lives in style:backGround. Export writes both; nothing has checked
 * which one P-touch reads.
 */
export function autoLength(): Probe {
  const c = place1d(20, 28, 1.0, { protocol: 'CODE128', data: 'AUTOLEN' });
  const nodes: Node[] = [
    c.node,
    caption({ x: 20, y: BAND_MID + 15, width: 128, height: 8 }, 'auto-length: expect ~160pt / 56mm'),
  ];
  return {
    file: '06-autolength.lbx',
    question:
      'Does P-touch open an auto-length file at the length we recorded in style:backGround, rather than at the 1000mm placeholder we are obliged to put in style:paper?',
    look: [
      'the label should open about 56mm long',
      'a label that opens 1000mm long means style:backGround is not where P-touch reads an auto-length extent, and every auto-length file we write is wrong',
    ],
    expect: ['paper height 2834.4pt (the 1000mm placeholder), background band 160pt'],
    nodes,
    length: 160,
    autoLength: true,
  };
}
