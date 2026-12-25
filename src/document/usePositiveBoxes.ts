import { useEffect } from 'react';
import type { Scene } from '@weasel-js/core';
import { setData, setPose } from '@weasel-js/core/ops';
import type { LabelLayer, LabelNodeData, LabelPose } from './label';

type LabelScene = Scene<LabelNodeData, LabelLayer, LabelPose>;

/** Dragging a handle past the far edge leaves a negative size, which export,
 *  print, and the label's length all misread. Stores the box it covers, inside
 *  the same undo step, turning a line to match. Returns its remover. */
export function keepBoxesPositive(scene: LabelScene): () => void {
  return scene.addEditPass(({ added, posed }) => {
    const ops = [...new Set([...added, ...posed])].flatMap((id) => {
      const node = scene.get(id);
      if (!node || (node.pose.width >= 0 && node.pose.height >= 0)) return [];
      const { pose, data } = node;
      const to = {
        x: Math.min(pose.x, pose.x + pose.width),
        y: Math.min(pose.y, pose.y + pose.height),
        width: Math.abs(pose.width),
        height: Math.abs(pose.height),
      };
      const mirrored = (pose.width < 0) !== (pose.height < 0);
      return [
        setPose({ id, from: pose, to }),
        ...(data.kind === 'line' && mirrored
          ? [setData({ id, from: data, to: { ...data, descending: !data.descending } })]
          : []),
      ];
    });
    return ops.length > 0 ? ops : null;
    // Ahead of the pass that sizes barcodes, which measures the box.
  }, { order: -1 });
}

export function usePositiveBoxes(scene: LabelScene): void {
  useEffect(() => keepBoxesPositive(scene), [scene]);
}
