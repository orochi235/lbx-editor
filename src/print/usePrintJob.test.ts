// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { toast } from '@weasel-js/ui/components/Toast';
import { usePrintJob } from './usePrintJob';

vi.mock('@weasel-js/ui/components/Toast', () => ({ toast: { danger: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

afterEach(() => vi.unstubAllGlobals());

it('sends no blank tape for an empty label', async () => {
  vi.stubGlobal('navigator', { usb: {} });
  const queryMedia = vi.fn();
  const { result } = renderHook(() => usePrintJob({
    printerRef: { current: { queryMedia } as never }, scene: { nodes: new Map() } as never, tapeSize: '12mm',
    labelLength: 200, paperHeight: 34, autoCut: true, ditherAlgorithm: 'bayer', cutMarks: [], preflightChecks: true,
    onBlocked: () => {},
  }));
  await act(() => result.current.handlePrint());
  expect(toast.info).toHaveBeenCalledWith('Nothing to print', expect.anything());
  expect(queryMedia).not.toHaveBeenCalled();
});
