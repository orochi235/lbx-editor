import { useEffect } from 'react';
import type { Scene } from '@weasel-js/core';
import { setPose } from '@weasel-js/core/ops';
import type { LabelLayer, LabelNodeData, LabelPose } from '@/document/label';
import { snapNodePose } from './dotSnap';
import { PRINT_DPI } from './tapeMedia';

type LabelScene = Scene<LabelNodeData, LabelLayer, LabelPose>;

/** Below this, in points, a size is already on the grid and only the sum differs. */
const SAME_PT = 1e-6;

/** Keeps every barcode a whole number of printer dots per module, whatever
 *  sized it, inside the undo step of the edit that did. Returns its remover. */
export function keepBarcodesOnDots(scene: LabelScene): () => void {
  return scene.addEditPass(({ added, posed, dataChanged }) => {
    const ops = [...new Set([...added, ...posed, ...dataChanged])].flatMap((id) => {
      const node = scene.get(id);
      if (!node || scene.isLocked(id)) return [];
      const to = snapNodePose(node.data, node.pose, PRINT_DPI);
      const moved = Math.abs(to.width - node.pose.width) > SAME_PT || Math.abs(to.height - node.pose.height) > SAME_PT;
      return moved ? [setPose({ id, from: node.pose, to })] : [];
    });
    return ops.length > 0 ? ops : null;
  });
}

export function useWholeDotBarcodes(scene: LabelScene): void {
  useEffect(() => keepBarcodesOnDots(scene), [scene]);
}
