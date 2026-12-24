import { describe, it, expect } from 'vitest';
import { nodeSummary } from './nodeSummary';
import type { LabelBarcodeData } from './label';

const barcode = (protocol: LabelBarcodeData['protocol']): LabelBarcodeData => ({
  kind: 'barcode',
  protocol,
  data: '1',
  barWidth: 1,
  barRatio: '1:3',
  humanReadable: false,
  humanReadableAlignment: 'CENTER',
  checkDigit: false,
  zeroFill: false,
  opaqueBackground: true,
});

describe('nodeSummary', () => {
  it('calls a barcode by its symbology, as the property panel does', () => {
    expect(nodeSummary(barcode('EAN13'))).toBe('Barcode EAN-13');
    expect(nodeSummary(barcode('RSS'))).toBe('Barcode GS1 DataBar');
  });
});
