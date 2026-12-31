import { barcode, caption, type Node } from '../nodes';
import type { Probe } from '../probe';

export function maxiCode(): Probe {
  const nodes: Node[] = [
    caption({ x: 4, y: 8, width: 96, height: 40 }, '08 MaxiCode on 24mm tape\n26.9mm into an 18.1mm band'),
    // Flush to the top edge rather than centered: centering would put the box
    // at a negative y, and a coordinate outside the sheet is a second reason
    // for P-touch to reject the object, which would confound the first.
    barcode({ x: 110, y: 0, width: 76.3, height: 76.3 }, { protocol: 'MAXICODE', data: '[)>01960840' }),
  ];
  return {
    file: '08-maxicode.lbx',
    question:
      'MaxiCode is refused here as a fixed 26.9mm symbol against an 18.1mm printable band. Does P-touch agree, or does it clamp, scale, or refuse the object?',
    look: [
      '76.3pt is 26.9mm; the tape is 68pt wide and its band 51.2pt, so the symbol cannot fit however it is placed',
      'if P-touch scales it down, the refusal in encode.ts is too strong and there is a size to draw after all',
    ],
    expect: ['object box 76.3pt square at x=110, deliberately larger than the tape'],
    nodes,
    length: 200,
  };
}
