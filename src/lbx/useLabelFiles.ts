import { useCallback, useRef } from 'react';
import { asNodeId, type Scene, type SelectionApi } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import type { LabelLayer, LabelNodeData, LabelPose } from '@/document/label';
import { exportLbx } from './lbxExport';
import { importLbx } from './lbxImport';
import { IMAGE_MARGIN_PT, readImageFile, toastUnreadableImage } from '@/images/readImageFile';
import { printableBandFor } from '@/printhead/tapeMedia';
import { genNodeId } from '@/document/nodeIds';
import type { LabelConfig } from '@/document/useLabelConfig';

interface LabelFilesArgs {
  scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
  selection: SelectionApi;
  config: LabelConfig;
}

/** Files in and out: Open and Export .lbx, and drops onto the canvas — a
 *  .lbx replaces the document, an image is added to it. */
export function useLabelFiles({ scene, selection, config }: LabelFilesArgs) {
  const { tapeSize, autoLength, labelLength, cutMarks } = config;
  const { setTapeSize, setAutoLength, setManualLength, setCutMarks } = config;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addImageFromFile = useCallback(async (file: File) => {
    const band = printableBandFor(tapeSize);
    try {
      const image = await readImageFile(file, autoLength ? Infinity : labelLength, band.height);
      const id = genNodeId();
      scene.add({
        kind: 'mark',
        id,
        layer: 'objects' as LabelLayer,
        pose: { x: 10, y: band.y + IMAGE_MARGIN_PT, width: image.defaultWidth, height: image.defaultHeight },
        data: {
          kind: 'image',
          src: image.src,
          originalName: image.originalName,
          mimeType: image.mimeType,
        },
      });
      selection.set([id]);
    } catch {
      toastUnreadableImage(file);
    }
  }, [scene, selection, autoLength, labelLength, tapeSize]);

  // Shared by the Open .lbx button and canvas drag-and-drop: replace the
  // whole document with the file's contents.
  const loadLbxFile = useCallback(async (file: File) => {
    try {
      const result = await importLbx(file);
      // Unlocked, because a locked object belongs to the label being replaced.
      scene.unlocked(() => scene.batch(`Open ${file.name}`, () => {
        for (const id of [...scene.nodes.keys()]) {
          scene.remove(id);
        }
        for (const node of result.nodes) {
          scene.add({
            kind: 'mark',
            id: asNodeId(node.id),
            layer: 'objects' as LabelLayer,
            pose: node.pose,
            data: node.data,
          });
        }
      }));
      // Ids can repeat between sessions, so what was selected could name a new object.
      selection.set([]);
      setTapeSize(result.tapeSize);
      setAutoLength(result.autoLength);
      setManualLength(result.labelLength);
      setCutMarks(result.cutMarks);
      if (result.unread > 0) {
        toast.warn('Some objects were left out', {
          description: `${result.unread} in "${file.name}" ${result.unread === 1 ? 'is' : 'are'} grouped or of a kind `
            + "this editor can't show. Exporting over the file would lose them.",
        });
      }
      if (result.turned > 0) {
        toast.warn('Some objects opened upright', {
          description: `${result.turned} in "${file.name}" ${result.turned === 1 ? 'is' : 'are'} turned, `
            + "which this editor can't show. Exporting saves them upright too.",
        });
      }
    } catch {
      toast.danger('Not a readable .lbx', {
        description: `"${file.name}" couldn't be parsed as a P-touch label file.`,
      });
    }
  }, [scene, selection, setTapeSize, setAutoLength, setManualLength, setCutMarks]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    // .lbx has no reliable MIME type (it's a zip) — go by extension.
    if (file.name.toLowerCase().endsWith('.lbx')) {
      void loadLbxFile(file);
    } else if (file.type.startsWith('image/')) {
      addImageFromFile(file);
    }
  }, [loadLbxFile, addImageFromFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleExport = useCallback(async () => {
    // `roots` is stacking order, back to front; `nodes` is insertion order,
    // which a restack leaves untouched.
    const nodes = scene.roots.flatMap((id) => {
      const node = scene.get(id);
      return node ? [{ id: node.id, data: node.data, pose: node.pose }] : [];
    });
    let buf: Uint8Array;
    try {
      buf = await exportLbx(nodes, tapeSize, autoLength, labelLength, cutMarks);
    } catch (err) {
      toast.danger('Export failed', { description: (err as Error).message });
      return;
    }
    const blob = new Blob([buf as BlobPart], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'label.lbx';
    a.click();
    URL.revokeObjectURL(url);
  }, [scene, tapeSize, autoLength, labelLength, cutMarks]);

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadLbxFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [loadLbxFile]);

  const openFilePicker = useCallback(() => fileInputRef.current?.click(), []);

  return { fileInputRef, handleImport, openFilePicker, handleExport, handleDrop, handleDragOver };
}
