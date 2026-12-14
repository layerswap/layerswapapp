import React, { FC } from "react";

type HowItWorksProps = {
    howItWorks: {
        header: string,
        firstStep: string,
        secondStep: string,
        thirdStep: string
    },
    note?: React.ReactNode
}

const HowItWorks: FC<HowItWorksProps> = ({ howItWorks, note }) => {

    return (
        <section className='space-y-5 text-primary-text'>
            <h2 className='text-xl sm:text-2xl font-semibold' >
                {howItWorks.header}
            </h2>
            <div className='flex flex-col gap-5 w-full relative'>
                <div className='w-full bg-secondary-500 rounded-lg flex gap-3 items-center p-2 z-10'>
                    <div className='text-lg bg-secondary-600 rounded-md w-full flex justify-center py-1 basis-1/12'>
                        1
                    </div>
                    <p className='text-secondary-text basis-11/12'>
                        {howItWorks.firstStep}
                    </p>
                </div>
                <hr className='rotate-90 w-40 absolute hidden sm:block z-0 top-28 sm:-left-[50px] text-secondary-500 bg-secondary-500' />

                <div className='w-full bg-secondary-500 rounded-lg flex gap-3 items-center p-2 z-10'>
                    <div className='text-lg bg-secondary-600 rounded-md w-full flex justify-center py-1 basis-1/12'>
                        2
                    </div>
                    <p className='text-secondary-text basis-11/12'>
                        {howItWorks.secondStep}
                    </p>
                </div>

                <div className='w-full bg-secondary-500 rounded-lg flex gap-3 items-center p-2 z-10'>
                    <div className='text-lg bg-secondary-600 rounded-md w-full flex justify-center py-1 basis-1/12'>
                        3
                    </div>
                    <p className='text-secondary-text basis-11/12'>
                        {howItWorks.thirdStep}
                    </p>
                </div>
            </div>
            {
                note &&
                <p className='italic text-sm text-primary-text mt-3'>
                    {note}
                </p>
            }
        </section>
    )
}

export default HowItWorks;