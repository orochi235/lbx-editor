// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { openPrefsSync } from '@weasel-js/prefs';
import { PREFS_SCHEMA } from './prefs';
import { PREFS_PREFIX, prefsStorage } from './prefsStorage';
import { useEditorPrefs } from './useEditorPrefs';

const open = () => openPrefsSync(PREFS_SCHEMA, { storage: prefsStorage, prefix: PREFS_PREFIX });

afterEach(async () => {
  cleanup();
  // The hook's store is shared, and closes a moment after its last user goes.
  await new Promise((done) => setTimeout(done));
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('prefsStorage', () => {
  it.each([
    ['printing.autoCut', 'lbx-editor.autoCut', '0', false],
    ['printing.printPreview', 'lbx-editor.printPreview', '1', true],
    ['printing.preflightChecks', 'lbx-editor.preflightChecks', '0', false],
    ['printing.dithering', 'lbx-editor.dither', 'floyd-steinberg', 'floyd-steinberg'],
    ['canvas.cassetteColors', 'lbx-editor.cassetteColors', '0', false],
    ['canvas.documentWarnings', 'lbx-editor.documentWarnings', '0', false],
    ['canvas.marginGuides', 'lbx-editor.marginGuides', '1', true],
  ] as const)('gives the app %s from %s', async (path, oldKey, saved, value) => {
    localStorage.setItem(oldKey, saved);
    expect(await prefsStorage.list(PREFS_PREFIX)).toEqual([[PREFS_PREFIX + path, value]]);
    const { result } = renderHook(useEditorPrefs);
    expect(result.current.get(path)).toBe(value);
  });

  it('reads them where there is no room to write', async () => {
    localStorage.setItem('lbx-editor.autoCut', '0');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    const prefs = open();
    prefs.set('canvas.marginGuides', true);
    await prefs.flush();
    expect(prefs.get('printing.autoCut')).toBe(false);
    expect(localStorage.getItem('lbx-editor.autoCut')).toBe('0');
  });

  it('lets a setting changed since win, and drops its old key', async () => {
    localStorage.setItem('lbx-editor.autoCut', '0');
    const prefs = open();
    prefs.set('printing.autoCut', true);
    await prefs.flush();
    expect(localStorage.getItem('lbx-editor.autoCut')).toBeNull();
    expect(open().get('printing.autoCut')).toBe(true);
    // A tab still on the old build can write it again.
    localStorage.setItem('lbx-editor.autoCut', '0');
    expect(open().get('printing.autoCut')).toBe(true);
  });

  it('does not bring an old value back once the setting is cleared', async () => {
    localStorage.setItem('lbx-editor.autoCut', '0');
    await prefsStorage.delete(`${PREFS_PREFIX}printing.autoCut`);
    expect(open().get('printing.autoCut')).toBe(true);
  });
});
