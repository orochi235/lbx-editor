import { describe, it, expect } from 'vitest';
import type { LabelBarcodeData } from '@/document/label';
import {
  barcodeProblemIn,
  tapeMismatchMessage,
  unrenderableBarcodeMessage,
  undersizedBarcodeMessage,
} from './printPreflight';

describe('tapeMismatchMessage', () => {
  it('names both widths on a mismatch', () => {
    const msg = tapeMismatchMessage(24, 12);
    expect(msg).toMatch(/24\s*mm/);
    expect(msg).toMatch(/12\s*mm/);
  });

  it('is null when the loaded tape matches', () => {
    expect(tapeMismatchMessage(12, 12)).toBeNull();
  });

  it('is null when the loaded width is unknown (printer asleep)', () => {
    expect(tapeMismatchMessage(12, null)).toBeNull();
  });

  it('is null when the printer reports no usable width', () => {
    expect(tapeMismatchMessage(12, 0)).toBeNull();
  });
});

describe('unrenderableBarcodeMessage', () => {
  it('blocks when a barcode could not be encoded', () => {
    expect(unrenderableBarcodeMessage(1)).toContain('1 barcode');
  });

  it('pluralizes', () => {
    expect(unrenderableBarcodeMessage(3)).toContain('3 barcodes');
  });

  it('passes when everything encoded', () => {
    expect(unrenderableBarcodeMessage(0)).toBeNull();
  });
});

describe('undersizedBarcodeMessage', () => {
  it('blocks when a barcode is under a dot per module', () => {
    expect(undersizedBarcodeMessage(1)).toContain('has 1 barcode scaled too small');
  });

  it('pluralizes', () => {
    expect(undersizedBarcodeMessage(2)).toContain('has 2 barcodes scaled too small');
  });

  it('passes when every barcode is big enough', () => {
    expect(undersizedBarcodeMessage(0)).toBeNull();
  });
});

describe('barcodeProblemIn', () => {
  const barcode: LabelBarcodeData = {
    kind: 'barcode',
    protocol: 'CODE128',
    data: '12345678',
    barWidth: 1.2,
    barRatio: '1:3',
    humanReadable: false,
    humanReadableAlignment: 'CENTER',
    checkDigit: false,
    zeroFill: false,
    opaqueBackground: true,
  };
  const at = (width: number) => ({ x: 0, y: 12, width, height: 40 });
  const fine = { data: barcode, pose: at(120) };
  const tiny = { data: barcode, pose: at(20) };
  const broken = { data: { ...barcode, protocol: 'EAN13' as const, data: 'nope' }, pose: at(120) };

  it('passes barcodes that render, even ones a scanner may struggle with', () => {
    expect(barcodeProblemIn([fine, { data: barcode, pose: at(55) }], 180)).toBeNull();
  });

  it('counts the barcodes too small to render', () => {
    expect(barcodeProblemIn([fine, tiny, tiny], 180)).toBe(undersizedBarcodeMessage(2));
  });

  it('names a barcode with no symbol first', () => {
    expect(barcodeProblemIn([tiny, broken], 180)).toBe(unrenderableBarcodeMessage(1));
  });
});
