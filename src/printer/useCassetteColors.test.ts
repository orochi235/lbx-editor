// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { PrinterStatus } from 'obwat';
import { useCassetteColors } from './useCassetteColors';

const colors = (tapeColor: string, textColor: string) =>
  renderHook(() => useCassetteColors(true, { tapeColor, textColor } as PrinterStatus)).result.current;

it('shows light ink on a dark tape when the printer cannot say which tape', () => {
  expect(colors('unknown', 'white')).toMatchObject({ inkCss: '#ffffff', tapeCss: '#1a1a1a' });
  expect(colors('unknown', 'black')).toMatchObject({ inkCss: '#000000', tapeCss: '#ffffff' });
  expect(colors('red', 'white')).toMatchObject({ inkCss: '#ffffff', tapeCss: '#e03131' });
});
