import { Dispatch, SetStateAction, useEffect, useState } from 'react';
import { getCookie } from '@/lib/cookies';

type CookiesState<T> = [T, Dispatch<SetStateAction<T>>];

function useCookiesState<T>(defaultValue: T, key: string): CookiesState<T> {
    let initialValue = defaultValue;

    if (typeof document !== 'undefined') {
        const value = getCookie(key)
        initialValue = value ? (JSON.parse(value) as T) : defaultValue
    }

    const [value, setValue] = useState<T>(initialValue);

    useEffect(() => {
        if (value && key) document.cookie = `${key}=${JSON.stringify(value)}`;
    }, [key, value]);

    return [value, setValue];
}

export { useCookiesState };
