// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { asNodeId, createScene } from '@weasel-js/core';
import type { LabelLayer, LabelNodeData, LabelPose } from './label';
import { useLabelConfig } from './useLabelConfig';

const rect = (id: string, x: number) => ({
  kind: 'mark' as const, id: asNodeId(id), layer: 'objects' as const, pose: { x, y: 8, width: 30, height: 20 },
  data: { kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000000', strokeWidth: 1, fillColor: null } satisfies LabelNodeData,
});

function setUp() {
  const scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  scene.add(rect('a', 400));
  const { result, rerender } = renderHook(() => useLabelConfig(scene, scene.getVersion(), (_, pose) => pose));
  const edit = (change: () => void) => { act(change); rerender(); };
  edit(() => { result.current.setAutoLength(true); result.current.setCutMarks([100, 300]); });
  expect(result.current.cutMarks).toEqual([100, 300]);
  edit(() => scene.remove(asNodeId('a')));
  expect(result.current.cutMarks).toEqual([]);
  return { scene, result, edit };
}

it('brings cut marks back with the objects an undo brings back', () => {
  const { scene, result, edit } = setUp();
  edit(() => scene.undo());
  expect(result.current.cutMarks).toEqual([100, 300]);
});

it('starts a new label without the last one’s hidden cut marks', () => {
  const { scene, result, edit } = setUp();
  edit(() => scene.add(rect('b', 400)));
  expect(result.current.placedMarks).toEqual([]);
});

it('fits an automatic length to the box an object takes up', () => {
  const scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  scene.add(rect('a', 10));
  const { result } = renderHook(() => useLabelConfig(scene, 0, (_, pose) => ({ ...pose, width: 500 })));
  act(() => result.current.setAutoLength(true));
  expect(result.current.labelLength).toBeGreaterThan(500);
});
