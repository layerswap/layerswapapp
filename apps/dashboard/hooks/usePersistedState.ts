import { Dispatch, SetStateAction, useEffect, useState } from 'react';
import { checkStorageIsAvailable, storageType } from '../helpers/storageAvailable';

type PersistedState<T> = [T, Dispatch<SetStateAction<T>>];

function usePersistedState<T>(defaultValue: T, key: string, type: storageType = 'localStorage'): PersistedState<T> {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = checkStorageIsAvailable(type) && window[type]?.getItem(key);
      return stored ? (JSON.parse(stored) as T) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      checkStorageIsAvailable(type) && window[type]?.setItem(key, JSON.stringify(value));
    } catch { /* Keep the in-memory value when storage is unavailable. */ }
  }, [key, type, value]);

  return [value, setValue];
}

export { usePersistedState };
