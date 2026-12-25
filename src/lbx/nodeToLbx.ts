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
    case 'line':
      return {
        type: 'line',
        position: { x: pose.x, y: pose.y, width: pose.width, height: pose.height },
        points: lineEndpoints(pose, data.descending).map((p) => ({ x: p.x, y: p.y })),
        pen: { style: 'SOLID', widthX: data.strokeWidth, widthY: data.strokeWidth, color: data.strokeStyle },
      };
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
