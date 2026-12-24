import { useTimerState } from '@/context/timer';
import React, { FC, SetStateAction, Dispatch } from 'react'

type TimerProps = {
    seconds?: number
    isStarted?: boolean;
    setIsStarted?: Dispatch<SetStateAction<boolean>>,
    waitingComponent: (remainigTime: string) => React.JSX.Element | React.JSX.Element[]
    children: React.JSX.Element | React.JSX.Element[]
}

const TimerWithContext: FC<TimerProps> = ({ isStarted, waitingComponent, children }) => {
    const { secondsRemaining, started } = useTimerState()
    const twoDigits = (num: number) => String(num).padStart(2, '0')

    const secondsToDisplay = secondsRemaining % 60
    const minutesRemaining = (secondsRemaining - secondsToDisplay) / 60
    const minutesToDisplay = minutesRemaining % 60

    return (
        <span>
            {
                started ?
                    waitingComponent(`${twoDigits(minutesToDisplay)}:${twoDigits(secondsToDisplay)}`)
                    :
                    children
            }
        </span>
    )
}


export default TimerWithContext