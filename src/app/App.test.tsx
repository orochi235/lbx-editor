// @vitest-environment jsdom
/** The editor whole, driven by its keys and panels, for what only the wiring
 *  between them decides. The canvas itself draws nothing here. */
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { iconTables } from '@/icons';
import { App } from './App';

const DOC_KEY = 'lbx-editor.doc';
// Long enough for a busy machine; nothing waits this long when it works.
const PATIENCE = { timeout: 15_000 };
vi.setConfig({ testTimeout: 60_000 });

const rect = (id: string, x: number) => ({
  id, kind: 'mark', layer: 'objects', pose: { x, y: 8, width: 30, height: 20 },
  data: { kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000000', strokeWidth: 1, fillColor: null },
});

interface Saved {
  cutMarks: number[];
  scene: { nodes: { id: string; kind: string; pose: { x: number; width: number; height: number }; data: object }[] };
}

/** Waits for the autosaved document to pass `check`. */
const expectSaved = (check: (doc: Saved) => void) =>
  waitFor(() => check(JSON.parse(localStorage.getItem(DOC_KEY) ?? 'null')), PATIENCE);

async function open(nodes: object[], config: object = {}) {
  localStorage.setItem(DOC_KEY, JSON.stringify({
    tapeSize: '24mm', autoLength: false, labelLength: 200, cutMarks: [], ...config,
    scene: { version: 3, systemLayers: [{ id: 'objects' }], nodes },
  }));
  render(<StrictMode><IconRegistryProvider icons={iconTables}><App /></IconRegistryProvider></StrictMode>);
  // Read by now, so what the tests see next is what the editor saved.
  localStorage.removeItem(DOC_KEY);
  await waitFor(() => expect(canvas()).not.toBeNull(), PATIENCE);
  // The canvas takes keys once it has been pressed.
  fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, buttons: 1 });
  fireEvent.pointerUp(canvas(), { pointerId: 1, button: 0 });
}

const canvas = () => document.querySelector('canvas')!;

const press = (key: string) => {
  fireEvent.keyDown(canvas(), { key, code: `Key${key.toUpperCase()}`, ctrlKey: true, bubbles: true });
};

const selectAll = async (count: number) => {
  press('a');
  await screen.findByText(`${count} selected`, {}, PATIENCE);
};

beforeEach(() => {
  // jsdom lays nothing out, and the canvas waits for a size.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('copies to the clipboard what a paste then adds', async () => {
  let text = '';
  vi.stubGlobal('ClipboardItem', class { constructor(readonly items: Record<string, Blob>) {} });
  const write = async ([item]: { items: Record<string, Blob> }[]) => {
    const reader = new FileReader();
    reader.onload = () => { text = reader.result as string; };
    reader.readAsText(item!.items['text/plain']!);
  };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } });
  await open([rect('a', 10)]);
  await selectAll(1);
  press('c');
  await waitFor(() => expect(text).not.toBe(''), PATIENCE);
  fireEvent.paste(canvas(), {
    clipboardData: { types: ['text/plain'], items: [], files: [], getData: () => text },
  });
  await expectSaved(({ scene }) => expect(new Set(scene.nodes.map((n) => n.id)).size).toBe(2));
});

it('makes no groups, which .lbx cannot hold', async () => {
  await open([rect('a', 10), rect('b', 60)]);
  await selectAll(2);
  press('g');
  press('d');
  await expectSaved(({ scene }) => expect(scene.nodes.map((n) => n.kind)).toEqual(['mark', 'mark', 'mark', 'mark']));
});

it('restores cut marks past the length a label starts at', async () => {
  await open([], { labelLength: 500, cutMarks: [100, 450] });
  await expectSaved(({ cutMarks }) => expect(cutMarks).toEqual([100, 450]));
});

it('saves cut marks the label is too short for now', async () => {
  await open([], { cutMarks: [100, 450] });
  expect(screen.queryByLabelText('Labels')).toHaveProperty('value', '2');
  await expectSaved(({ cutMarks }) => expect(cutMarks).toEqual([100, 450]));
});

const barcode = (id: string, x: number) => ({
  ...rect(id, x), pose: { x, y: 8, width: 25.2, height: 25.2 },
  data: {
    kind: 'barcode', protocol: 'QRCODE', data: 'hello', barWidth: 1, barRatio: '1:3', humanReadable: false,
    humanReadableAlignment: 'CENTER', checkDigit: false, zeroFill: false, opaqueBackground: true,
  },
});

const type = (label: string, value: string) => {
  const field = screen.getByLabelText(label);
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

it('sizes a 2D barcode by the side that was typed, in whole dots', async () => {
  await open([barcode('a', 10)]);
  await selectAll(1);
  type('W', '40');
  // 21 modules of 5 dots, at 0.4pt a dot.
  await expectSaved(({ scene }) => expect(scene.nodes[0]!.pose.width).toBeCloseTo(42));
  // Three more versions up: 33 modules, of 3 dots each to stay near its size.
  type('Data', 'https://example.com/a/longer/address/than/before');
  await expectSaved(({ scene }) => expect(scene.nodes[0]!.pose.width / 33 / 0.4).toBeCloseTo(3));
});

it('edits what is unlocked, and nothing that is locked', async () => {
  await open([rect('a', 10), { ...rect('b', 60), locked: true }]);
  const rows = screen.getAllByRole('row');
  // Frontmost first, so this is the locked one.
  fireEvent.click(rows[0]!);
  expect((await screen.findByLabelText('W', {}, PATIENCE)).getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(rows[1]!, { ctrlKey: true });
  await screen.findByText('2 objects, 1 locked', {}, PATIENCE);
  type('W', '40');
  await expectSaved(({ scene }) => expect(scene.nodes.map((n) => n.pose.width)).toEqual([40, 30]));
});

/** The label point under the pointer, as the status bar reads it out. */
const pointAt = async (clientX: number, clientY: number) => {
  fireEvent.pointerMove(canvas(), { pointerId: 1, clientX, clientY });
  const readout = document.querySelector('.editor-status__cursor')!;
  await waitFor(() => expect(readout.textContent).toMatch(/\d/), PATIENCE);
  const [x, y] = readout.textContent!.match(/-?[\d.]+/g)!.map((mm) => Number(mm) * 72 / 25.4);
  return { x: x!, y: y! };
};

/** Drags between label points, one step at a time. */
const dragThrough = async (points: [number, number][], keys: object = {}) => {
  const a = await pointAt(0, 0);
  const b = await pointAt(800, 600);
  points.forEach(([x, y], i) => {
    const at = {
      pointerId: 1, button: 0, buttons: 1, ...keys,
      clientX: (x - a.x) / (b.x - a.x) * 800, clientY: (y - a.y) / (b.y - a.y) * 600,
    };
    fireEvent[i === 0 ? 'pointerDown' : 'pointerMove'](canvas(), at);
    if (i === points.length - 1) fireEvent.pointerUp(canvas(), { ...at, buttons: 0 });
  });
};

it('stores the box covered by an object dragged through its own far edge', async () => {
  await open([rect('a', 90)]);
  await selectAll(1);
  // The bottom right corner, carried up and to the left of the top left one.
  await dragThrough([[120, 28], [100, 10], [60, 2]]);
  await expectSaved(({ scene }) => {
    const { x, width, height } = scene.nodes[0]!.pose;
    expect(x).toBeCloseTo(60, 0);
    expect(width).toBeCloseTo(30, 0);
    expect(height).toBeCloseTo(6, 0);
  });
});

it('lengthens a level line by as far as Shift drags its end, wherever it was pressed', async () => {
  const line = { kind: 'line', strokeStyle: '#000000', strokeWidth: 1, descending: true };
  await open([{ ...rect('a', 50), pose: { x: 50, y: 30, width: 60, height: 0.5 }, data: line }]);
  await selectAll(1);
  await dragThrough([[111, 30.5], [120, 33], [141, 34]], { shiftKey: true });
  await expectSaved(({ scene }) => {
    expect(scene.nodes[0]!.pose.width).toBeCloseTo(90, 0);
    expect(scene.nodes[0]!.pose.height).toBe(0.5);
  });
});

it('keeps the shape a file gave a PDF417 until its text outgrows it', async () => {
  const pdf417 = { width: 1.2, row: '13', column: '2', eccLevel: 'auto' };
  const node = barcode('a', 10);
  await open([{ ...node, data: { ...node.data, protocol: 'PDF417', data: 'PROBE-PDF417-SHAPE', pdf417 } }]);
  await selectAll(1);
  type('Data', 'PROBE-PDF417-SHAPF');
  await expectSaved(({ scene }) => expect(scene.nodes[0]!.data).toMatchObject({ data: 'PROBE-PDF417-SHAPF', pdf417 }));
  type('Data', 'x'.repeat(120));
  await expectSaved(({ scene }) =>
    expect(scene.nodes[0]!.data).toMatchObject({ pdf417: { ...pdf417, row: 'auto', column: 'auto' } }));
});

it('holds the fields when everything selected is locked', async () => {
  await open([{ ...rect('a', 10), locked: true }, { ...rect('b', 60), locked: true }]);
  const rows = screen.getAllByRole('row');
  fireEvent.click(rows[0]!);
  fireEvent.click(rows[1]!, { ctrlKey: true });
  await screen.findByText('2 objects, 2 locked', {}, PATIENCE);
  const field = screen.getByLabelText<HTMLInputElement>('W');
  expect([field.getAttribute('aria-disabled'), field.value]).toEqual(['true', '30.0']);
});
