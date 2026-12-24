import { useInterval } from '@/hooks/useInterval';
import React, { useCallback, useState } from 'react'

const TimerStateContext = React.createContext<DataContextType | null>(null);


type DataContextType = {
    started: boolean;
    secondsRemaining: number;
    start: (seconds: number) => void,
}

export function TimerProvider({ children }: { children: React.JSX.Element | React.JSX.Element[] }) {

    const [secondsRemaining, setSecondsRemaining] = useState<number>(0)
    const [started, setStarted] = useState(false)

    const start = useCallback((seconds: number) => {
        const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 60
        setSecondsRemaining(safeSeconds)
        setStarted(true)
    }, [])

    const callback = useCallback(() => {
        if (secondsRemaining > 0) {
            if (secondsRemaining == 1) {
                setStarted(false)
            }
            setSecondsRemaining(secondsRemaining - 1)

        }
    }, [secondsRemaining])

    useInterval(
        callback,
        started ? 1000 : null,
    )

    return (
        <TimerStateContext.Provider value={{ started, secondsRemaining, start }}>
            {children}
        </TimerStateContext.Provider>
    )
}

export function useTimerState() {
    const data = React.useContext(TimerStateContext);

    if (!data) {
        throw new Error('useTimerState must be used within a TimerProvider');
    }

    return data;
}

