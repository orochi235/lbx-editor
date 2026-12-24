// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPrefsSync } from '@weasel-js/prefs';
import { PREFS_SCHEMA } from './prefs';
import { PREFS_PREFIX, prefsStorage } from './prefsStorage';

const open = () => openPrefsSync(PREFS_SCHEMA, { storage: prefsStorage, prefix: PREFS_PREFIX });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('prefsStorage', () => {
  it('reads settings saved under the old keys', () => {
    localStorage.setItem('lbx-editor.autoCut', '0');
    localStorage.setItem('lbx-editor.marginGuides', '1');
    localStorage.setItem('lbx-editor.dither', 'floyd-steinberg');
    const prefs = open();
    expect(prefs.get('printing.autoCut')).toBe(false);
    expect(prefs.get('canvas.marginGuides')).toBe(true);
    expect(prefs.get('printing.dithering')).toBe('floyd-steinberg');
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
