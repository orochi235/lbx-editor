// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { usePrintPreview } from './usePrintPreview';
import { renderForPrint } from './printRender';

const ready = vi.hoisted(() => ({ image: new Set<() => void>(), glyph: new Set<() => void>() }));
const subscribeTo = (set: Set<() => void>) => (fn: () => void) => { set.add(fn); return () => set.delete(fn); };

vi.mock('@weasel-js/core', () => ({ subscribeImageReady: (fn: () => void) => subscribeTo(ready.image)(fn) }));
vi.mock('@weasel-js/font', () => ({ subscribeGlyphReady: (fn: () => void) => subscribeTo(ready.glyph)(fn) }));
vi.mock('obwat', () => ({ ditherToMask: () => new Uint8Array(4) }));
vi.mock('@/fonts/fonts', () => ({ registerFonts: async () => {} }));
vi.mock('./printPreview', () => ({ maskToRgba: () => new Uint8ClampedArray(4) }));
vi.mock('./printRender', () => ({ renderForPrint: vi.fn(() => ({ rgba: { width: 1, height: 1 }, protect: null })) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ImageData', class {});
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() { return { putImageData() {} }; }
    transferToImageBitmap() { return { close() {} }; }
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = () => act(() => vi.advanceTimersByTimeAsync(200));

it('renders again when an image or a font arrives, and stops listening after', async () => {
  const { unmount } = renderHook(() => usePrintPreview({
    enabled: true, scene: null as never, sceneVersion: 0, tapeSize: '24mm', labelLength: 100, paperHeight: 60,
    inkCss: '#000', ditherAlgorithm: 'bayer',
  }));
  await pass();
  expect(renderForPrint).toHaveBeenCalledTimes(1);
  for (const [kind, calls] of [['image', 2], ['glyph', 3]] as const) {
    act(() => ready[kind].forEach((fn) => fn()));
    await pass();
    expect(renderForPrint).toHaveBeenCalledTimes(calls);
  }
  unmount();
  expect(ready.image.size + ready.glyph.size).toBe(0);
});
