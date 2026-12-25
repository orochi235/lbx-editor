// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { asNodeId, createScene, type Scene, type SelectionApi } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import type { LabelLayer, LabelNodeData, LabelPose } from '@/document/label';
import type { LabelConfig } from '@/document/useLabelConfig';
import { exportLbx } from './lbxExport';
import { importLbx } from './lbxImport';
import { useLabelFiles } from './useLabelFiles';

vi.mock('./lbxExport', () => ({ exportLbx: vi.fn() }));
vi.mock('./lbxImport', () => ({ importLbx: vi.fn() }));
vi.mock('@weasel-js/ui/components/Toast', () => ({ toast: { danger: vi.fn(), warn: vi.fn() } }));

const rect: LabelNodeData = {
  kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000000', strokeWidth: 1, fillColor: null,
};
const pose = { x: 0, y: 0, width: 10, height: 10 };
const opened = {
  nodes: [{ id: 'new', data: rect, pose }], tapeSize: '12mm' as const, autoLength: false, labelLength: 90, cutMarks: [30],
  turned: 0, unread: 0,
};
const config = {
  tapeSize: '24mm', autoLength: true, labelLength: 200, cutMarks: [],
  setTapeSize: vi.fn(), setAutoLength: vi.fn(), setManualLength: vi.fn(), setCutMarks: vi.fn(),
} as unknown as LabelConfig;

const selection = { set: vi.fn() } as unknown as SelectionApi;
let scene: Scene<LabelNodeData, LabelLayer, LabelPose>;

beforeEach(() => {
  vi.clearAllMocks();
  scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  scene.add({ kind: 'mark', id: asNodeId('old'), layer: 'objects', pose, data: rect });
});

const files = () => renderHook(() => useLabelFiles({
  scene, selection, config,
})).result.current;

const open = () => files().handleImport(
  { target: { files: [new File([], 'a.lbx')] } } as unknown as React.ChangeEvent<HTMLInputElement>,
);

it('opens a file over a locked object', async () => {
  vi.mocked(importLbx).mockResolvedValue(opened);
  scene.setLocked(asNodeId('old'), true);
  await open();
  expect([...scene.nodes.keys()]).toEqual(['new']);
  expect(config.setTapeSize).toHaveBeenCalledWith('12mm');
  // An id from an earlier session can come back as another object's.
  expect(selection.set).toHaveBeenCalledWith([]);
  expect(toast.danger).not.toHaveBeenCalled();
});

it('leaves the label as it was when a file will not open', async () => {
  vi.mocked(importLbx).mockResolvedValue({ ...opened, nodes: [...opened.nodes, ...opened.nodes] });
  await open();
  expect(toast.danger).toHaveBeenCalled();
  expect([...scene.nodes.keys()]).toEqual(['old']);
  expect(config.setTapeSize).not.toHaveBeenCalled();
});

it('says when objects lost their angle', async () => {
  vi.mocked(importLbx).mockResolvedValue({ ...opened, turned: 2 });
  await open();
  expect(toast.warn).toHaveBeenCalledWith(expect.any(String), { description: expect.stringContaining('2 in "a.lbx" are turned') });
});

it('says why an export failed', async () => {
  vi.mocked(exportLbx).mockRejectedValue(new Error('too long'));
  await files().handleExport();
  expect(toast.danger).toHaveBeenCalledWith('Export failed', { description: 'too long' });
});

it('says when a file holds more than it opened', async () => {
  vi.mocked(importLbx).mockResolvedValue({ ...opened, unread: 1 });
  await open();
  expect(toast.warn).toHaveBeenCalledWith(expect.any(String), { description: expect.stringContaining('1 in "a.lbx" is grouped') });
});
