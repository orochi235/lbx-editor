import { describe, it, expect } from 'vitest';
import { DOC_KEY, UNREADABLE_KEY, restoreAutosave } from './autosaveStore';

function memoryStorage(entries: Record<string, string> = {}, { full = false } = {}): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      map.set(k, v);
    },
  };
}

const fail = () => {
  throw new Error('unreadable');
};

describe('restoreAutosave', () => {
  it('hands the stored document to apply', () => {
    const storage = memoryStorage({ [DOC_KEY]: '{"a":1}' });
    const seen: string[] = [];

    expect(restoreAutosave(() => storage, (raw) => seen.push(raw))).toBe(true);
    expect(seen).toEqual(['{"a":1}']);
    expect(storage.getItem(DOC_KEY)).toBe('{"a":1}');
  });

  it('sets a snapshot that fails to restore aside instead of deleting it', () => {
    const storage = memoryStorage({ [DOC_KEY]: 'not json' });

    expect(restoreAutosave(() => storage, fail)).toBe(true);
    expect(storage.getItem(DOC_KEY)).toBeNull();
    expect(storage.getItem(UNREADABLE_KEY)).toBe('not json');
  });

  it('keeps saving off when a failed snapshot cannot be set aside', () => {
    const storage = memoryStorage({ [DOC_KEY]: 'not json' }, { full: true });

    expect(restoreAutosave(() => storage, fail)).toBe(false);
    expect(storage.getItem(DOC_KEY)).toBe('not json');
  });

  it('restores nothing, without throwing, when storage is unavailable', () => {
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError');
    };

    expect(restoreAutosave(blocked, fail)).toBe(true);
  });
});
