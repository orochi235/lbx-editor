/** One node as the .lbx object that stands for it. */
import type { LabelObject as LbxObject } from 'bil-lbx';
import { base64ToBytes } from '@/images/imageUtils';
import { lineEndpoints, type LabelNodeData, type LabelPose } from '@/document/label';
import { barcodeToLbx } from './barcodeToLbx';

export function nodeToLbx(data: LabelNodeData, pose: LabelPose): LbxObject {
  switch (data.kind) {
    case 'text':
      return {
        type: 'text',
        position: { x: pose.x, y: pose.y, width: pose.width, height: pose.height },
        font: {
          name: data.fontFamily,
          size: data.fontSize,
          weight: data.fontWeight,
          italic: data.italic,
        },
        data: data.text,
        horizontalAlignment: data.horizontalAlignment,
        verticalAlignment: data.verticalAlignment,
        textStyle: { color: data.color },
      };
    case 'rect':
      return {
        type: 'rect',
        position: { x: pose.x, y: pose.y, width: pose.width, height: pose.height },
        shape: data.rounded ? 'ROUNDRECTANGLE' : 'RECTANGLE',
        roundnessX: data.roundness,
        roundnessY: data.roundness,
        pen: data.strokeWidth > 0
          ? { style: 'INSIDEFRAME', widthX: data.strokeWidth, widthY: data.strokeWidth, color: data.strokeStyle }
          : { style: 'NULL' },
        ...(data.fillColor ? { brush: { style: 'SOLID', color: data.fillColor } } : {}),
      };
    case 'line': {
      const [a, b] = lineEndpoints(pose, data.descending);
      const pen = data.strokeWidth;
      return {
        type: 'line',
        // P-touch's box takes in the pen as well as the line.
        position: {
          x: Math.min(a.x, b.x) - pen / 2,
          y: Math.min(a.y, b.y) - pen / 2,
          width: Math.abs(b.x - a.x) + pen,
          height: Math.abs(b.y - a.y) + pen,
        },
        points: [a, b],
        pen: { style: 'SOLID', widthX: pen, widthY: pen, color: data.strokeStyle },
      };
    }
    case 'barcode':
      return barcodeToLbx(data, pose);
    case 'image':
      return {
        type: 'image',
        position: { x: pose.x, y: pose.y, width: pose.width, height: pose.height },
        imageData: base64ToBytes(data.src),
        originalName: data.originalName,
      };
  }
}
