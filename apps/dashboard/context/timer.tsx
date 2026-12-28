import { useInterval } from '@/hooks/useInterval';
import React, { useCallback, useState } from 'react'

const TimerStateContext = React.createContext<DataContextType | null>(null);


type DataContextType = {
    started: boolean;
    secondsRemaining: number;
    startUntil: (deadline: number) => void,
}

export function TimerProvider({ children }: { children: React.JSX.Element | React.JSX.Element[] }) {

    const [secondsRemaining, setSecondsRemaining] = useState<number>(0)
    const [deadline, setDeadline] = useState(0)
    const started = secondsRemaining > 0

    const startUntil = useCallback((deadline: number) => {
        setDeadline(deadline)
        setSecondsRemaining(secondsLeft(deadline))
    }, [])

    // Background tabs may skip ticks. Recompute from the deadline each time.
    useInterval(() => setSecondsRemaining(secondsLeft(deadline)), started ? 1000 : null)

    return (
        <TimerStateContext.Provider value={{ started, secondsRemaining, startUntil }}>
            {children}
        </TimerStateContext.Provider>
    )
}

function secondsLeft(deadline: number) {
    return Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
}

export function useTimerState() {
    const data = React.useContext(TimerStateContext);

    if (!data) {
        throw new Error('useTimerState must be used within a TimerProvider');
    }

    return data;
}

