import { beforeEach, expect, it } from 'vitest';
import { asNodeId, createScene, type Scene } from '@weasel-js/core';
import type { LabelLayer, LabelNodeData, LabelPose } from '@/document/label';
import { snapNodePose } from './dotSnap';
import { PRINT_DPI } from './tapeMedia';
import { keepBarcodesOnDots } from './useWholeDotBarcodes';

const id = asNodeId('b');
const data: LabelNodeData = {
  kind: 'barcode', protocol: 'CODE39', data: 'ABC', barWidth: 1, barRatio: '1:3', humanReadable: false,
  humanReadableAlignment: 'CENTER', checkDigit: false, zeroFill: false, opaqueBackground: true,
};
const pose = snapNodePose(data, { x: 5, y: 5, width: 150, height: 20 }, PRINT_DPI);
const off = { ...pose, width: pose.width * 1.37 };

let scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
const width = () => scene.get(id)!.pose.width;

beforeEach(() => {
  scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  scene.add({ kind: 'mark', id, layer: 'objects', pose, data });
  keepBarcodesOnDots(scene);
});

it('corrects a size the grid cannot print, as part of the same undo step', () => {
  scene.setPose(id, off);
  expect(width()).toBeCloseTo(snapNodePose(data, off, PRINT_DPI).width);
  expect(width()).not.toBeCloseTo(off.width);
  scene.undo();
  expect(width()).toBeCloseTo(pose.width);
});

it('refits a barcode whose contents changed its module count', () => {
  const longer = { ...data, data: 'ABCDEFGH' };
  scene.update(id, { data: longer });
  expect(width()).toBeCloseTo(snapNodePose(longer, pose, PRINT_DPI).width);
  expect(width()).not.toBeCloseTo(pose.width);
});

it('corrects one as it arrives', () => {
  scene.add({ kind: 'mark', id: asNodeId('c'), layer: 'objects', pose: off, data });
  expect(scene.get(asNodeId('c'))!.pose.width).toBeCloseTo(snapNodePose(data, off, PRINT_DPI).width);
});
