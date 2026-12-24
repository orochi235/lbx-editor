import { describe, it, expect } from 'vitest';
import { carryOldPrefs } from './carryOldPrefs';

function area(held: Record<string, string>, refuses = false) {
  const kept = new Map(Object.entries(held));
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (refuses) throw new Error('quota');
      kept.set(key, value);
    },
    removeItem: (key: string) => void kept.delete(key),
  };
}

describe('carryOldPrefs', () => {
  it('moves flags and the dither to the keys the store reads', () => {
    const store = area({
      'lbx-editor.autoCut': '0', 'lbx-editor.marginGuides': '1', 'lbx-editor.dither': 'floyd-steinberg',
    });
    carryOldPrefs(store);
    expect(Object.fromEntries(store.kept)).toEqual({
      'lbx-editor.prefs.printing.autoCut': 'false',
      'lbx-editor.prefs.canvas.marginGuides': 'true',
      'lbx-editor.prefs.printing.dithering': '"floyd-steinberg"',
    });
  });

  it('keeps a value the store already holds', () => {
    const store = area({ 'lbx-editor.autoCut': '0', 'lbx-editor.prefs.printing.autoCut': 'true' });
    carryOldPrefs(store);
    expect(Object.fromEntries(store.kept)).toEqual({ 'lbx-editor.prefs.printing.autoCut': 'true' });
  });

  it('leaves the old key where the new one cannot be written', () => {
    const store = area({ 'lbx-editor.autoCut': '0' }, true);
    carryOldPrefs(store);
    expect(Object.fromEntries(store.kept)).toEqual({ 'lbx-editor.autoCut': '0' });
  });
});
