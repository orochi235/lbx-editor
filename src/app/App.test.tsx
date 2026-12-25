// @vitest-environment jsdom
/** The editor whole, driven by its keys and panels, for what only the wiring
 *  between them decides. The canvas itself draws nothing here. */
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { iconTables } from '@/icons';
import { App } from './App';

const DOC_KEY = 'lbx-editor.doc';
const SAVED_MS = 400;

const rect = (id: string, x: number) => ({
  id, kind: 'mark', layer: 'objects', pose: { x, y: 8, width: 30, height: 20 },
  data: { kind: 'rect', rounded: false, roundness: 0, strokeStyle: '#000000', strokeWidth: 1, fillColor: null },
});

const settle = (ms = SAVED_MS) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });

const saved = () => JSON.parse(localStorage.getItem(DOC_KEY)!) as {
  cutMarks: number[];
  scene: { nodes: { id: string; kind: string; pose: { x: number } }[] };
};

async function open(nodes: object[], config: object = {}) {
  localStorage.setItem(DOC_KEY, JSON.stringify({
    tapeSize: '24mm', autoLength: false, labelLength: 200, cutMarks: [], ...config,
    scene: { version: 3, systemLayers: [{ id: 'objects' }], nodes },
  }));
  render(<StrictMode><IconRegistryProvider icons={iconTables}><App /></IconRegistryProvider></StrictMode>);
  await settle();
  // The canvas takes keys once it has been pressed.
  fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, buttons: 1 });
  fireEvent.pointerUp(canvas(), { pointerId: 1, button: 0 });
}

const canvas = () => document.querySelector('canvas')!;

const press = (key: string) => {
  fireEvent.keyDown(canvas(), { key, code: `Key${key.toUpperCase()}`, ctrlKey: true, bubbles: true });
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
  press('a');
  press('c');
  await settle(50);
  fireEvent.paste(canvas(), {
    clipboardData: { types: ['text/plain'], items: [], files: [], getData: () => text },
  });
  await waitFor(() => expect(new Set(saved().scene.nodes.map((n) => n.id)).size).toBe(2), { timeout: 3000 });
});

it('makes no groups, which .lbx cannot hold', async () => {
  await open([rect('a', 10), rect('b', 60)]);
  press('a');
  await settle(50);
  expect(screen.queryByText('2 selected')).not.toBeNull();
  press('g');
  await settle();
  expect(saved().scene.nodes.map((n) => n.kind)).toEqual(['mark', 'mark']);
});

it('restores cut marks past the length a label starts at', async () => {
  await open([], { labelLength: 500, cutMarks: [100, 450] });
  expect(saved().cutMarks).toEqual([100, 450]);
});
