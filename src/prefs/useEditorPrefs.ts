import type { PrefsStore } from '@weasel-js/prefs';
import { usePrefsStore } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';
import { PREFS_PREFIX, PREFS_SCHEMA } from './prefs';

export type EditorPrefs = PrefsStore<typeof PREFS_SCHEMA>;

const STORE = { storage: localStorageAdapter, prefix: PREFS_PREFIX };

/** The editor's settings, kept across reloads. The dialog and the panels are
 *  handed this one store, so a change in either shows in both. */
export function useEditorPrefs(): EditorPrefs {
  return usePrefsStore(PREFS_SCHEMA, STORE);
}
