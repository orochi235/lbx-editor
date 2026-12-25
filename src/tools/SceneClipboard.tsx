import { useMemo } from 'react';
import { sceneToAdapter, useDepSource, type Scene, type SelectionApi } from '@weasel-js/core';
import { useClipboardOps } from '@weasel-js/editing';
import type { LabelLayer, LabelNodeData, LabelPose } from '@/document/label';

/** What Cut, Copy, and Paste act on. `presets.clipboard` brings their keys but
 *  not this, and a child of the canvas is where it can be given. */
export function SceneClipboard({ scene, selection }: {
  scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
  selection: SelectionApi;
}) {
  const adapter = useMemo(() => sceneToAdapter(scene), [scene]);
  const clipboard = useClipboardOps(adapter, {
    getSelection: () => [...selection.current],
    onPaste: (ids) => selection.set(ids),
  });
  useDepSource('clipboard', () => clipboard);
  return null;
}
