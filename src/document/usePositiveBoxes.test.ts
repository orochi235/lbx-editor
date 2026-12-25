import { beforeEach, expect, it } from 'vitest';
import { asNodeId, createScene, type Scene } from '@weasel-js/core';
import { lineEndpoints, type LabelLayer, type LabelLineData, type LabelNodeData, type LabelPose } from './label';
import { keepBoxesPositive } from './usePositiveBoxes';

const id = asNodeId('a');
const pose = { x: 40, y: 20, width: 60, height: 20 };
const line: LabelLineData = { kind: 'line', strokeStyle: '#000000', strokeWidth: 1, descending: true };

let scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
beforeEach(() => {
  scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  keepBoxesPositive(scene);
  scene.add({ kind: 'mark', id, layer: 'objects', pose, data: line });
});

const ends = () => {
  const node = scene.get(id)!;
  return lineEndpoints(node.pose, (node.data as LabelLineData).descending).sort((a, b) => a.x - b.x);
};

it.each([
  { ...pose, height: -10 },
  { ...pose, x: 120, width: -20 },
  { x: 120, y: 90, width: -20, height: -50 },
])('stores the box a flipped line covers, and the same line: %o', (flipped) => {
  scene.setPose(id, flipped);
  const node = scene.get(id)!;
  expect(Math.min(node.pose.width, node.pose.height)).toBeGreaterThan(0);
  expect(ends()).toEqual(lineEndpoints(flipped, true).sort((a, b) => a.x - b.x));
  scene.undo();
  expect(scene.get(id)).toMatchObject({ pose, data: line });
});
