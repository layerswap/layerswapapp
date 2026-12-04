/** A wallet's token balance, or a pulse placeholder while it loads. */
export function WalletBalanceView({ amount, asset, isLoading }: { amount: string, asset?: string, isLoading?: boolean }) {
    return (
        <div className="text-right text-secondary-text font-normal text-sm">
            {
                isLoading ?
                    <div className='h-3.5 w-20 inline-flex bg-gray-500 rounded-xs animate-pulse' />
                    :
                    <>
                        <span>{amount}</span> <span>{asset}</span>
                    </>
            }
        </div>
    )
}
