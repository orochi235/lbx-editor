import type { PrefPath } from '@weasel-js/prefs';
import { localStorageAdapter, readLocal, writeLocal, type SyncStorageAdapter } from '@weasel-js/storage';
import type { PREFS_SCHEMA } from './prefs';

/** Prepended to a setting's path to make its `localStorage` key. */
export const PREFS_PREFIX = 'lbx-editor.prefs.';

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
const oldKeyOf = new Map(Object.entries(OLD_KEYS).map(([path, old]) => [PREFS_PREFIX + path, old]));

/** `held`, plus each setting still kept only under its old key. */
function withOldKeys(held: [string, unknown][]): [string, unknown][] {
  const have = new Set(held.map(([key]) => key));
  const carried = [...oldKeyOf].flatMap(([key, oldKey]): [string, unknown][] => {
    const old = have.has(key) ? undefined : readLocal(oldKey);
    // Flags were kept as 1 and 0; the dither as its name.
    return old === undefined ? [] : [[key, old === 1 ? true : old === 0 ? false : old]];
  });
  return [...held, ...carried];
}

/** Once a setting is written or cleared under its own key, its old one has no say. */
function dropOldKey(key: string) {
  const oldKey = oldKeyOf.get(key);
  if (oldKey !== undefined) writeLocal(oldKey, undefined);
}

/**
 * `localStorage`, answering for settings saved before the store too. Each is
 * read where it is, so storage with no room left can't lose one, and the store
 * writes it back under its own key when it can.
 */
export const prefsStorage: SyncStorageAdapter = {
  ...localStorageAdapter,
  listSync: (prefix) => withOldKeys(localStorageAdapter.listSync(prefix)),
  list: async (prefix) => withOldKeys(await localStorageAdapter.list(prefix)),
  set: async (key, value) => {
    await localStorageAdapter.set(key, value);
    dropOldKey(key);
  },
  delete: async (key) => {
    await localStorageAdapter.delete(key);
    dropOldKey(key);
  },
};
