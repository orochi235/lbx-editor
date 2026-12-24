import type { PrefPath } from '@weasel-js/prefs';
import { readLocal, writeLocal, type StorageArea } from '@weasel-js/storage';
import { PREFS_PREFIX, type PREFS_SCHEMA } from './prefs';

/** Where each setting was kept before the schema named its key. */
const OLD_KEYS: Record<PrefPath<typeof PREFS_SCHEMA>, string> = {
  'printing.autoCut': 'lbx-editor.autoCut',
  'printing.printPreview': 'lbx-editor.printPreview',
  'printing.preflightChecks': 'lbx-editor.preflightChecks',
  'printing.dithering': 'lbx-editor.dither',
  'canvas.cassetteColors': 'lbx-editor.cassetteColors',
  'canvas.documentWarnings': 'lbx-editor.documentWarnings',
  'canvas.marginGuides': 'lbx-editor.marginGuides',
};

/**
 * Moves settings saved under the old keys to the ones the store reads. Call it
 * before the store opens. An old key goes only once its value has landed.
 */
export function carryOldPrefs(area?: StorageArea): void {
  for (const [path, oldKey] of Object.entries(OLD_KEYS)) {
    const old = readLocal(oldKey, area);
    if (old === undefined) continue;
    const newKey = PREFS_PREFIX + path;
    // Flags were kept as 1 and 0; the dither as its name.
    const value = old === 1 ? true : old === 0 ? false : old;
    const held = readLocal(newKey, area) !== undefined;
    if (held || writeLocal(newKey, value, area)) writeLocal(oldKey, undefined, area);
  }
}
