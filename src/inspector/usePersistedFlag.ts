import { useCallback, useState } from 'react';
import { readLocal, writeLocal } from '@weasel-js/storage';

/** An on/off choice kept in `localStorage` under `key` as 1 or 0. Where the
 *  browser refuses storage, it just won't survive a reload. */
export function usePersistedFlag(key: string, fallback: boolean): [boolean, (on: boolean) => void] {
  const [value, setValue] = useState(() => {
    const held = readLocal(key);
    return held === 1 ? true : held === 0 ? false : fallback;
  });
  const set = useCallback((on: boolean) => {
    setValue(on);
    writeLocal(key, on ? 1 : 0);
  }, [key]);
  return [value, set];
}
