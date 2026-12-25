import type { PrefsStore } from '@weasel-js/prefs';
import { usePrefsStore } from '@weasel-js/prefs/react';
import { PREFS_SCHEMA } from './prefs';
import { PREFS_PREFIX, prefsStorage } from './prefsStorage';

export type EditorPrefs = PrefsStore<typeof PREFS_SCHEMA>;

const STORE = { storage: prefsStorage, prefix: PREFS_PREFIX };

/** The editor's settings, kept across reloads. The dialog and the panels are
 *  handed this one store, so a change in either shows in both. */
export function useEditorPrefs(): EditorPrefs {
  return usePrefsStore(PREFS_SCHEMA, STORE);
}
