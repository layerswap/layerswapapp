import { FC } from "react"

type BenefitsProps = {
    benefits: {
        header: string
        perks: {
            name: string
            icon: React.ReactNode
            description: React.ReactNode
        }[]
    }
}

const Benefits: FC<BenefitsProps> = ({ benefits }) => {
    return <div className='space-y-1 text-primary-text'>
        <h2 className='text-2xl font-semibold' >
            {benefits.header}
        </h2>
        <div>
            <h2 className="sr-only">Our benefits</h2>
            <div className="mx-auto max-w-7xl pt-4">
                <div className="mx-auto grid max-w-2xl grid-cols-1 gap-x-8 gap-y-8">
                    {benefits.perks.map((perk) => (
                        <div key={perk.name} className="sm:flex sm:items-start">
                            <div className="sm:flex-shrink-0 mt-1">
                                <div className="flow-root">
                                    {perk.icon}
                                </div>
                            </div>
                            <div className="mt-3 sm:ml-3 sm:mt-0">
                                <h3 className="text-lg font-medium">{perk.name}</h3>
                                <p className="text-base text-secondary-text">{perk.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
}

export default Benefits