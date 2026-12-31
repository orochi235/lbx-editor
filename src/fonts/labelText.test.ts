/** Measured with the shipped Inter, as the canvas and the print draw it. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { registerFont } from '@weasel-js/core';
import type { LabelTextData } from '@/document/label';
import { registeredFamilies, markFamilyRegistered } from './fonts';
import { occupiedBox, textInkBox } from './labelText';

const text: LabelTextData = {
  kind: 'text', text: 'Warehouse', fontFamily: 'Inter', fontSize: 12, fontWeight: 700, italic: false,
  horizontalAlignment: 'LEFT', verticalAlignment: 'CENTER', color: '#000000',
};
const pose = { x: 10, y: 5, width: 40, height: 20 };

it('goes by the box until there is a font to measure with', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(textInkBox(text, pose)).toBeNull();
  expect(occupiedBox(text, pose)).toBe(pose);
});

describe('with the font loaded', () => {
  beforeAll(async () => {
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public${url}`)));
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }));
    await registerFont('Inter', { weight: 700, style: 'normal' }, '/fonts/Inter-700.json', '/fonts/Inter-700.png');
    markFamilyRegistered('Inter');
    expect(registeredFamilies()).toContain('Inter');
  });

  it('takes in a word too long for its box', () => {
    expect(occupiedBox(text, pose).width).toBeCloseTo(67.7, 1);
    expect(occupiedBox({ ...text, horizontalAlignment: 'RIGHT' }, pose).x).toBeCloseTo(-17.7, 1);
  });

  it('keeps the box where the text fits it', () => {
    expect(occupiedBox({ ...text, text: 'Hi' }, pose)).toEqual(pose);
    expect(textInkBox({ ...text, text: 'Hi' }, pose)).toMatchObject({ height: expect.closeTo(12), y: expect.closeTo(9) });
  });

  it('covers every line of text that outgrows its box', () => {
    expect(textInkBox({ ...text, text: 'Kitchen 2nd shelf' }, pose)!.height).toBeCloseTo(3 * 14.4 - 2.4);
  });
});
