/** Against weasel's own `registerFont`, which refuses a second atlas for a
 *  variant it holds unless told the atlas replaces the first. */
import { afterEach, expect, it, vi } from 'vitest';
import { addCustomFont } from './customFonts';

const metricsJson = JSON.stringify({
  pages: ['a.png'],
  chars: [{ id: 65, char: 'A', width: 1, height: 1, xoffset: 0, yoffset: 0, xadvance: 1, x: 0, y: 0, page: 0 }],
  info: { face: 'Again', size: 42 },
  common: { lineHeight: 51, base: 41, scaleW: 512, scaleH: 512, pages: 1 },
  distanceField: { fieldType: 'msdf', distanceRange: 4 },
});

afterEach(() => vi.unstubAllGlobals());

it('takes a font added a second time', async () => {
  vi.stubGlobal('fetch', async () => new Response(metricsJson));
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }));
  const font = { family: 'Again', weight: 400, style: 'normal' as const, metricsJson, atlasBlob: new Blob(['png']) };
  await addCustomFont(font, () => {});
  await expect(addCustomFont(font, () => {})).resolves.toBeUndefined();
});
