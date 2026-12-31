import { useEffect, useRef } from 'react';
import type { Scene } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import { TAPE_SIZES, type LabelLayer, type LabelNodeData, type LabelPose, type TapeSize } from './label';
import { migratePersistedScene } from './docMigrate';
import { bumpNodeIdCounter } from './nodeIds';
import type { LabelConfig } from './useLabelConfig';
import { DOC_KEY, restoreAutosave } from './autosaveStore';

/**
 * Restores the autosaved document once on mount (before the save effect ever
 * writes), then debounce-saves scene + tape config on every committed change.
 * A snapshot that fails to restore is set aside rather than deleted, and
 * saving stays off if it can't be. A save that fails, as when storage is full,
 * says so once until one works again.
 */
export function useAutosave(
  scene: Scene<LabelNodeData, LabelLayer, LabelPose>,
  sceneVersion: number,
  config: LabelConfig,
): void {
  const { tapeSize, autoLength, manualLength, placedMarks } = config;
  const { setTapeSize, setManualLength, setAutoLength, setCutMarks } = config;

  const restoredRef = useRef(false);
  const canSaveRef = useRef(true);
  const failingRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    canSaveRef.current = restoreAutosave(() => localStorage, (raw) => {
      const doc = JSON.parse(raw) as {
        tapeSize?: TapeSize;
        autoLength?: boolean;
        labelLength?: number;
        cutMarks?: number[];
        scene?: Parameters<typeof scene.loadState>[0];
      };
      if (doc.tapeSize && doc.tapeSize in TAPE_SIZES) setTapeSize(doc.tapeSize);
      if (typeof doc.labelLength === 'number' && Number.isFinite(doc.labelLength) && doc.labelLength > 0) {
        setManualLength(doc.labelLength);
      }
      if (typeof doc.autoLength === 'boolean') setAutoLength(doc.autoLength);
      if (Array.isArray(doc.cutMarks) && doc.cutMarks.every((x) => typeof x === 'number' && Number.isFinite(x))) {
        setCutMarks(doc.cutMarks);
      }
      if (doc.scene) {
        // `loadState` stores node data verbatim, so a field added since this
        // snapshot was written arrives undefined and the compiler can't see it.
        scene.loadState(migratePersistedScene(doc.scene));
        bumpNodeIdCounter(scene.nodes.keys());
      }
    });
  }, [scene]);

  useEffect(() => {
    if (!canSaveRef.current) return;
    const save = () => {
      window.removeEventListener('pagehide', save);
      try {
        localStorage.setItem(
          DOC_KEY,
          // labelLength persists the manual value: under auto-length the
          // length is derived from the scene, so it restores itself.
          JSON.stringify({ tapeSize, autoLength, labelLength: manualLength, cutMarks: placedMarks, scene: scene.toJSON() }),
        );
        failingRef.current = false;
      } catch {
        if (failingRef.current) return;
        failingRef.current = true;
        toast.warn('This label is no longer being saved', {
          description: "It's too big for this browser's storage. Export it before you close or reload the page.",
        });
      }
    };
    const handle = setTimeout(save, 300);
    // A page on its way out won't wait for the timer. Only an unsaved edit is
    // written then: an idle tab closing must not undo what another tab saved.
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(handle);
      window.removeEventListener('pagehide', save);
    };
  }, [scene, sceneVersion, tapeSize, autoLength, manualLength, placedMarks]);
}
