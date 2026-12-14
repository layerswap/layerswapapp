import LayerSwapApiClient, { Balances } from "@/lib/layerswapApiClient"
import { X } from "lucide-react"
import { ChangeEvent, FC, useState } from "react"

type CheckBalanceProps = {
    network: string,
    assets: string[]
}

const CheckBalance: FC<CheckBalanceProps> = ({ network, assets }) => {

    const [inputValue, setInputValue] = useState<string | undefined>()
    const [errorMessage, setErrorMessage] = useState<string | undefined>()
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [balances, setBalances] = useState<Balances | undefined>()

    const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        setInputValue(e.target.value)
    }

    const balancesArray = balances && Object.keys(balances).map(a => ({ asset: a, amount: balances[a].amount, decimals: balances[a].decimals }))

    const fetchBalances = async () => {
        const apiClient = new LayerSwapApiClient()
        if (!inputValue) return
        try {
            setIsLoading(true)
            const res = await apiClient.GetNetworkBalances({ network, assets, address: inputValue })
            if (res.data) setBalances(res.data)
        }
        catch (e) {
            setErrorMessage('')
        }
        finally {
            setIsLoading(false)
        }
    }

    const handleRemoveAddress = () => {
        setInputValue("")
        setBalances(undefined)
    }

    return (
        <div className="text-left">
            <label htmlFor={'address'}>Address</label>
            <div className="flex flex-wrap flex-col md:flex-row items-center mt-1.5">
                <div className="relative flex grow rounded-lg shadow-sm  bg-secondary-700 border-secondary-500 border focus-within:ring-0 focus-within:ring-primary focus-within:border-primary">
                    <input
                        onChange={handleInputChange}
                        value={inputValue}
                        placeholder={'Input address'}
                        autoCorrect="off"
                        type={"text"}
                        disabled={false}
                        name={'address'}
                        id={'address'}
                        tabIndex={0}
                        className={`disabled:cursor-not-allowed grow h-12 border-none leading-4  block font-semibold w-full bg-secondary-700 rounded-lg truncate hover:overflow-x-scroll focus:ring-0 focus:outline-none px-3`}
                    />
                    {
                        inputValue &&
                        <span className="inline-flex items-center mx-2">
                            <button
                                type="button"
                                className="p-0.5 duration-200 transition  hover:bg-secondary-400  rounded-md border border-secondary-500 hover:border-secondary-200"
                                onClick={handleRemoveAddress}
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </span>
                    }

                </div>
                {
                    inputValue &&
                    <span className="inline-flex items-center">
                        <div className="text-xs flex items-center space-x-2 md:ml-3 bg-secondary-500 rounded-md border border-secondary-500">
                            <button
                                type="button"
                                className="p-0.5 duration-200 transition hover:bg-secondary-400 rounded-md border border-secondary-500 hover:border-secondary-200 disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={fetchBalances}
                                disabled={isLoading}
                            >
                                <div className="flex items-center px-2 text-sm py-1 font-semibold">
                                    Get
                                </div>
                            </button>
                        </div>
                    </span>
                }
                {
                    errorMessage &&
                    <div className="basis-full text-xs text-primary">
                        {errorMessage}
                    </div>
                }

            </div>
            {
                balancesArray &&
                <div>
                    {
                        balancesArray.map((b, index) => (
                            <div key={index}>
                                {b.asset}: {b.amount}
                            </div>
                        ))
                    }
                </div>
            }
        </div>
    )
}

export default CheckBalance