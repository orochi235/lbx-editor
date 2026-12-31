/** Every field .lbx carries for each kind of object reaches the file. */
import { describe, it, expect } from 'vitest';
import { nodeToLbx } from './nodeToLbx';

const POSE = { x: 3, y: 4, width: 50, height: 20 };

describe('nodeToLbx', () => {
  it('writes a text object', () => {
    expect(nodeToLbx({
      kind: 'text', text: 'hi', fontFamily: 'Gill Sans', fontSize: 9, fontWeight: 700, italic: true,
      horizontalAlignment: 'RIGHT', verticalAlignment: 'BOTTOM', color: '#112233',
    }, POSE)).toEqual({
      type: 'text', position: POSE, data: 'hi',
      font: { name: 'Gill Sans', size: 9, weight: 700, italic: true },
      horizontalAlignment: 'RIGHT', verticalAlignment: 'BOTTOM', textStyle: { color: '#112233' },
    });
  });

  it.each([[true, 'ROUNDRECTANGLE'], [false, 'RECTANGLE']])('writes a rect, rounded %s', (rounded, shape) => {
    expect(nodeToLbx({
      kind: 'rect', rounded, roundness: 6, strokeWidth: 1.5, strokeStyle: '#445566', fillColor: null,
    }, POSE)).toEqual({
      type: 'rect', position: POSE, shape, roundnessX: 6, roundnessY: 6,
      pen: { style: 'INSIDEFRAME', widthX: 1.5, widthY: 1.5, color: '#445566' },
    });
  });

  it('writes a filled rect with no outline', () => {
    expect(nodeToLbx({
      kind: 'rect', rounded: false, roundness: 0, strokeWidth: 0, strokeStyle: '#445566', fillColor: '#a0b0c0',
    }, POSE)).toMatchObject({ pen: { style: 'NULL' }, brush: { style: 'SOLID', color: '#a0b0c0' } });
  });

  it.each([
    [true, [{ x: 3, y: 4 }, { x: 53, y: 24 }]],
    [false, [{ x: 3, y: 24 }, { x: 53, y: 4 }]],
  ])('writes a line, descending %s', (descending, points) => {
    expect(nodeToLbx({ kind: 'line', descending, strokeWidth: 2, strokeStyle: '#778899' }, POSE)).toEqual({
      type: 'line', position: { x: 2, y: 3, width: 52, height: 22 }, points,
      pen: { style: 'SOLID', widthX: 2, widthY: 2, color: '#778899' },
    });
  });

  it('writes an image byte for byte', () => {
    const bytes = new Uint8Array([0x42, 0x4d, 0, 127, 128, 255]);
    expect(nodeToLbx({
      kind: 'image', src: Buffer.from(bytes).toString('base64'), originalName: 'logo.bmp', mimeType: 'image/bmp',
    }, POSE)).toEqual({ type: 'image', position: POSE, imageData: bytes, originalName: 'logo.bmp' });
  });

  it('writes what a barcode was set to, and its own size where it does not encode', () => {
    const pdf417 = { width: 1.1, row: '9', column: '3', eccLevel: '4' };
    expect(nodeToLbx({
      kind: 'barcode', protocol: 'PDF417', data: '', barWidth: 0.8, barRatio: '1:2', humanReadable: true,
      humanReadableAlignment: 'RIGHT', checkDigit: true, zeroFill: true, opaqueBackground: false, pdf417,
    }, POSE)).toEqual({
      type: 'barcode', position: POSE, protocol: 'PDF417', data: '', barWidth: 0.8, barRatio: '1:2',
      humanReadable: true, humanReadableAlignment: 'RIGHT', checkDigit: true, zeroFill: true,
      brush: { style: 'NULL' }, pdf417,
    });
  });
});
