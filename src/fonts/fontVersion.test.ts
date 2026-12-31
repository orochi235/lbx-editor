// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import type { LabelTextData } from '@/document/label';
import { addCustomFont } from './customFonts';
import { markFamilyRegistered, registerFonts } from './fonts';
import { occupiedBox, useOccupiedBox } from './labelText';

const text: LabelTextData = {
  kind: 'text', text: 'iiiiiiiiiiiiiiiiiiii', fontFamily: 'Zebra', fontSize: 12, fontWeight: 400, italic: false,
  horizontalAlignment: 'LEFT', verticalAlignment: 'CENTER', color: '#000000',
};
const pose = { x: 10, y: 5, width: 40, height: 20 };

it('measures again once a family added while running is its own', async () => {
  vi.stubGlobal('fetch', async (url: string) =>
    new Response(url.startsWith('blob:') ? metricsJson : url.includes('local') ? null : readFileSync(`public${url}`),
      { status: url.includes('local') ? 404 : 200 }));
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }));
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:zebra', revokeObjectURL: () => {} }));
  const metricsJson = readFileSync('public/fonts/JetBrainsMono-400.json', 'utf8');
  await registerFonts();
  const { result } = renderHook(() => useOccupiedBox()(text, pose).width);
  const before = result.current;
  await act(async () => {
    await addCustomFont({ family: 'Zebra', weight: 400, style: 'normal', metricsJson, atlasBlob: new Blob(['png']) }, markFamilyRegistered);
  });
  expect(result.current).not.toBeCloseTo(before);
  expect(result.current).toBeCloseTo(occupiedBox(text, pose).width);
});
