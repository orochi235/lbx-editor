// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { createScene } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';
import type { LabelLayer, LabelNodeData, LabelPose } from './label';
import { DOC_KEY } from './autosaveStore';
import { useAutosave } from './useAutosave';
import type { LabelConfig } from './useLabelConfig';

vi.mock('@weasel-js/ui/components/Toast', () => ({ toast: { warn: vi.fn() } }));

const config = { tapeSize: '12mm', autoLength: false, manualLength: 200, placedMarks: [] } as unknown as LabelConfig;

function setUp() {
  const scene = createScene<LabelNodeData, LabelLayer, LabelPose>({ systemLayers: [{ id: 'objects' }] });
  return renderHook(({ version }) => useAutosave(scene, version, config), { initialProps: { version: 0 } });
}

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); });

it('says once that saving has stopped, and again if it stops again', () => {
  const { rerender } = setUp();
  const edit = (version: number) => { rerender({ version }); vi.advanceTimersByTime(300); };
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  edit(1);
  edit(2);
  expect(toast.warn).toHaveBeenCalledTimes(1);
  full.mockRestore();
  edit(3);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  edit(4);
  expect(toast.warn).toHaveBeenCalledTimes(2);
});

it('saves an edit still waiting when the page goes, and nothing from an idle one', () => {
  setUp();
  window.dispatchEvent(new Event('pagehide'));
  expect(localStorage.getItem(DOC_KEY)).not.toBeNull();
  vi.advanceTimersByTime(300);
  localStorage.setItem(DOC_KEY, 'from another tab');
  window.dispatchEvent(new Event('pagehide'));
  expect(localStorage.getItem(DOC_KEY)).toBe('from another tab');
});
