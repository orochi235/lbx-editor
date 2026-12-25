import { useEffect } from 'react';
import type { Scene } from '@weasel-js/core';
import { setData, setPose } from '@weasel-js/core/ops';
import type { LabelLayer, LabelNodeData, LabelPose } from './label';

type LabelScene = Scene<LabelNodeData, LabelLayer, LabelPose>;

/** The box a negative size covers, and a line turned to match; null where the
 *  size is positive already. */
export function coveredBox({ pose, data }: { pose: LabelPose; data: LabelNodeData }) {
  if (pose.width >= 0 && pose.height >= 0) return null;
  const mirrored = (pose.width < 0) !== (pose.height < 0);
  return {
    pose: {
      x: Math.min(pose.x, pose.x + pose.width),
      y: Math.min(pose.y, pose.y + pose.height),
      width: Math.abs(pose.width),
      height: Math.abs(pose.height),
    },
    data: data.kind === 'line' && mirrored ? { ...data, descending: !data.descending } : data,
  };
}

/** Dragging a handle past the far edge leaves a negative size, which export,
 *  print, and the label's length all misread. Stores the box it covers, inside
 *  the same undo step, turning a line to match. Returns its remover. */
export function keepBoxesPositive(scene: LabelScene): () => void {
  return scene.addEditPass(({ added, posed }) => {
    const ops = [...new Set([...added, ...posed])].flatMap((id) => {
      const node = scene.get(id);
      const covered = node && coveredBox(node);
      if (!covered) return [];
      return [
        setPose({ id, from: node.pose, to: covered.pose }),
        ...(covered.data === node.data ? [] : [setData({ id, from: node.data, to: covered.data })]),
      ];
    });
    return ops.length > 0 ? ops : null;
    // Ahead of the pass that sizes barcodes, which measures the box.
  }, { order: -1 });
}

export function usePositiveBoxes(scene: LabelScene): void {
  useEffect(() => keepBoxesPositive(scene), [scene]);
}
