import { expect, it, vi } from 'vitest';
import { readImageFile } from './readImageFile';

vi.mock('@weasel-js/ui/components/Toast', () => ({ toast: {} }));
vi.stubGlobal('createImageBitmap', async () => ({ width: 200, height: 100, close() {} }));
vi.stubGlobal('FileReader', class {
  result = 'data:image/png;base64,AA==';
  onload: (() => void) | null = null;
  readAsDataURL() { queueMicrotask(() => this.onload?.()); }
});

const size = async (length: number) => {
  const { defaultWidth, defaultHeight } = await readImageFile(new File(['x'], 'a.png', { type: 'image/png' }), length, 54);
  return [defaultWidth, defaultHeight];
};

it('fits an image to the label, by height alone where its length follows its content', async () => {
  expect(await size(120)).toEqual([100, 50]);
  expect(await size(Infinity)).toEqual([100, 50]);
  expect(await size(12)).toEqual([6, 3]);
});
