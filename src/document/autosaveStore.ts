/** Autosaved document (scene + tape config) — restored on load so a refresh
 *  doesn't lose the label being edited. */
export const DOC_KEY = 'lbx-editor.doc';
/** Where a snapshot that failed to restore is set aside, so the next autosave
 *  can't overwrite the only copy of it. */
export const UNREADABLE_KEY = 'lbx-editor.doc.unreadable';

/**
 * Hands the stored document to `apply`. When reaching or reading storage
 * throws (disabled storage throws on the `localStorage` getter itself),
 * nothing is restored. When `apply` throws, the snapshot moves to `UNREADABLE_KEY`.
 * Returns whether autosave may write: false only when a failed snapshot could
 * not be set aside, because saving over it would destroy the only copy.
 */
export function restoreAutosave(getStorage: () => Storage, apply: (raw: string) => void): boolean {
  let storage: Storage;
  let raw: string | null;
  try {
    storage = getStorage();
    raw = storage.getItem(DOC_KEY);
  } catch {
    return true;
  }
  if (!raw) return true;
  try {
    apply(raw);
    return true;
  } catch {
    try {
      storage.setItem(UNREADABLE_KEY, raw);
      storage.removeItem(DOC_KEY);
      return true;
    } catch {
      return false;
    }
  }
}
