import { Dispatch, FC, SetStateAction } from 'react';
import { displayUnits, truncateDecimals } from '@layerswap/utils';
import { useFormikContext } from 'formik';
import { useBalance } from '@/lib/balances/useBalance';
import { useQuoteData } from '@/hooks/useFee';
import GasIcon from '@/components/Icons/GasIcon';
import { SwapFormValues } from '../SwapFormValues';
import { VaulDrawer } from '@layerswap/ui-kit/internal';

type RefuelModalProps = {
    openModal: boolean,
    setOpenModal: Dispatch<SetStateAction<boolean>>
    fee: ReturnType<typeof useQuoteData>['quote']
}

const RefuelModal: FC<RefuelModalProps> = ({ openModal, setOpenModal, fee }) => {
    const {
        values,
    } = useFormikContext<SwapFormValues>();

    const { to, refuel, destination_address } = values || {};

    const nativeAsset = to?.token
    const { balances } = useBalance(destination_address, to)
    const destNativeTokenBalance = balances?.find(b => b.token === nativeAsset?.symbol && b.network === to?.name)

    return (
        <VaulDrawer show={openModal} setShow={setOpenModal} modalId={"refuel"}>
            <VaulDrawer.Snap id="item-1">
                <div className="flex flex-col items-center gap-2 text-center space-y-3">
                    <div className="relative z-10 flex items-center justify-center rounded-xl p-3 bg-secondary-500">
                        <GasIcon className="h-[52px] w-[52px] text-primary-200" aria-hidden="true" />
                    </div>
                    <p className="text-2xl">About Refuel</p>
                    <p className="text-secondary-text max-w-sm">
                        {
                            fee?.refuel && refuel ?
                                <>
                                    <span><span>We&apos;ll convert</span> <span>${fee?.refuel?.amount_in_usd}</span> <span>of your transfer into</span> <span>{nativeAsset?.asset}</span> <span>so you can start using your funds on the destination chain immediately.</span></span>
                                </>
                                :
                                <>
                                    <span><span>We&apos;ll convert a small portion of your transfer into</span> <span>{nativeAsset?.asset}</span> <span>so you can start using your funds on the destination chain immediately.</span></span>
                                </>
                        }
                    </p>
                    {
                        (refuel || destNativeTokenBalance?.amount !== undefined) ?
                            <div className="flex flex-col space-y-2 w-full bg-secondary-700 overflow-hidden ">
                                {
                                    destNativeTokenBalance?.amount !== undefined ?
                                        <div className="gap-4 flex relative items-center outline-hidden w-full text-primary-text px-4 py-3 bg-secondary-500 rounded-xl">
                                            <div className="flex items-center justify-between w-full">
                                                <div className="text-secondary-text">
                                                    <span>Current balance</span>
                                                </div>
                                                <p className='text-end'>
                                                    <span>{displayUnits(destNativeTokenBalance.amount, destNativeTokenBalance.decimals, nativeAsset?.precision)} {nativeAsset?.asset}</span>
                                                </p>
                                            </div>
                                        </div>
                                        :
                                        null
                                }
                                {
                                    (refuel && fee?.refuel && nativeAsset) ?
                                        <div className="gap-4 flex relative items-center outline-hidden w-full text-primary-text px-4 py-3 bg-secondary-500 rounded-xl">
                                            <div className="flex items-center justify-between w-full">
                                                <div className="text-secondary-text">
                                                    You will receive
                                                </div>
                                                <p>
                                                    <span>{truncateDecimals(fee.refuel.amount, nativeAsset.precision)} {nativeAsset?.asset}</span>
                                                </p>
                                            </div>
                                        </div>
                                        :
                                        null
                                }
                            </div> : null
                    }
                </div>
            </VaulDrawer.Snap>
        </VaulDrawer>
    )
}

export default RefuelModal
