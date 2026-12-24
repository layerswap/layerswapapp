import Image from "next/image";
import { Transaction } from "@/models/Swap";
import { formatAmount } from "@/helpers/formatAmount";
import CopyButton from "./buttons/copyButton";
import { shortenAddress } from "@/lib/utils";
import Link from "next/link";
import { getExplorerUrl } from "@layerswap/utils";

export default function Refund({ refund }: { refund: Transaction }) {
    const asset = refund.token;
    const network = refund.network;
    const txHash = refund.transaction_hash;

    return (
        <div className="mb-2 grid w-full items-baseline gap-y-3 rounded-3xl bg-secondary-700 p-4">
            <div className="flex items-center text-primary-text">
                <div className="mr-2 text-2xl font-medium">Refund</div>
            </div>
            <div className="relative grid w-full grid-cols-1 divide-y divide-secondary-300 overflow-hidden rounded-2xl bg-secondary-500 text-primary-text sm:grid-cols-8">
                <div className="flex-1 p-4 whitespace-nowrap sm:col-span-2">
                    <div className="text-base font-normal text-secondary-text">Asset</div>
                    <div className="flex items-center">
                        <span className="text-sm lg:text-base font-medium text-primary-text flex items-center">
                            <Image alt="Source token icon" src={asset?.logo || ''} width={20} height={20} decoding="async" data-nimg="responsive" className="rounded-md mr-2" />
                            {formatAmount(refund?.amount)} {asset?.asset}
                        </span>
                    </div>
                </div>
                <div className="flex-1 p-4 border-secondary-400 sm:border-l sm:col-span-2">
                    <div className="text-base font-normal text-secondary-text">Network</div>
                    <div className="flex items-center">
                        <Image alt="Source chain icon" src={network?.logo || ''} width={20} height={20} decoding="async" data-nimg="responsive" className="rounded-md mr-2" />
                        <span className="text-sm lg:text-base font-medium text-primary-text">{network?.display_name}</span>
                    </div>
                </div>
                <div className="flex flex-col p-4 border-secondary-400 sm:border-l sm:col-span-4">
                    <div className="text-base font-normal text-secondary-text">Transaction</div>
                    <div className="text-sm lg:text-base font-medium text-tx-base w-full">
                        <div className="flex justify-between items-center text-primary-text">

                            <Link
                                href={getExplorerUrl(network?.transaction_explorer_template, txHash) || '#'}
                                target="_blank"
                                className="hover:text-secondary-text w-fit contents items-center"
                            >
                                <span className="break-all">
                                    {shortenAddress(txHash)}
                                </span>
                            </Link>
                            <CopyButton toCopy={txHash} iconHeight={16} iconClassName="order-2" iconWidth={16} className="ml-2" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
