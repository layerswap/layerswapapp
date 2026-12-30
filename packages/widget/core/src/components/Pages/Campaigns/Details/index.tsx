'use client'
import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC, useCallback } from "react"
import { Gift } from "lucide-react"
import LayerSwapApiClient, { Campaign } from "@/lib/apiClients/layerSwapApiClient"
import useSWR from "swr"
import type { ApiResponse } from "@layerswap/widget-types"
import SubmitButton from "@/components/Buttons/submitButton";
import { ImageWithFallback, WalletIcon } from "@layerswap/ui-kit/internal";
import LinkWrapper from "@/components/Common/LinkWrapper";
import { Widget } from "@/components/Widget/Index";
import Leaderboard from "./Leaderboard"
import Rewards from "./Rewards";
import SpinIcon from "@/components/Icons/spinIcon"
import useWallet from "@/hooks/useWallet"
import { useConnectModal } from "@/components/Wallet/WalletModal"

export const CampaignDetailsComponent: FC<{ campaignName: string | undefined; inlineBottomSpacing?: boolean }> = ({ campaignName, inlineBottomSpacing }) => {
    const t = useTranslation()

    const apiClient = new LayerSwapApiClient()
    const { data: campaignsData, isLoading } = useSWR<ApiResponse<Campaign[]>>('/campaigns', apiClient.fetcher)
    const campaign = campaignsData?.data?.find(c => c.name === campaignName)
    const network = campaign?.network

    const { provider } = useWallet(network, 'autofill')
    const { connect } = useConnectModal()

    const handleConnect = useCallback(async () => {
        await connect(provider)
    }, [provider, network])

    const wallet = provider?.activeWallet
    const isConnected = !!wallet?.address

    if (isLoading) {
        return <Loading />
    }

    if (!campaign) {
        return <NotFound />
    }

    return (
        <div className="h-full flex flex-col justify-between gap-3">
            <Widget.Content fitContent>
                <div className="space-y-5">
                    <div className="flex items-center gap-1">
                        <div className="h-7 w-7 relative">
                            {(campaign.logo_url || network?.logo) && <ImageWithFallback
                                src={(campaign.logo_url || network?.logo) as string}
                                alt={t("Project Logo")}
                                height="40"
                                width="40"
                                loading="eager"
                                className="rounded-md object-contain" />}
                        </div>
                        <p className="font-bold text-xl text-left flex items-center text-primary-text">
                            {campaign.display_name}
                        </p>
                    </div>
                    {
                        isConnected ?
                            <Rewards campaign={campaign} />
                            :
                            <BriefInformation campaign={campaign} />
                    }
                    <Leaderboard campaign={campaign} />
                </div>
            </Widget.Content>
            <>
                {
                    !isConnected &&
                    <Widget.Footer inlineBottomSpacing={inlineBottomSpacing}>
                        <SubmitButton data-attr="connect-wallet" isDisabled={false} isSubmitting={false} onClick={handleConnect} icon={<WalletIcon className="stroke-2 w-6 h-6" />}>
                            {t("Connect a wallet")}
                        </SubmitButton>
                    </Widget.Footer>
                }
            </>
        </div>
    )
}

type BriefInformationProps = {
    campaign: Campaign,
}
const BriefInformation: FC<BriefInformationProps> = ({ campaign }) =>
    {
    const t = useTranslation()
    return <p className="text-secondary-text text-base">
        {campaign.description ?
            campaign.description
            :
            <>
                <span>{t("You can earn $")}</span>
                <span>{campaign?.token.asset}</span>
                <span>{t(" tokens by transferring assets to ")}</span>
                <span>{campaign.network.display_name}.</span>
                <span> {t("For each transaction, you'll receive ")}</span>
                <span>{campaign?.percentage}</span>
                <span>{t("% of paid fees back. ")}</span>
            </>
        }
    </p>
}

const Loading = () => <Widget.Content>
    <div className="absolute top-[calc(50%-5px)] left-[calc(50%-5px)]">
        <SpinIcon className="animate-spin h-5 w-5" />
    </div>
</Widget.Content>

const NotFound = () => {
    const t = useTranslation()
    return <Widget.Content>
    <div className="h-[364px] flex flex-col items-center justify-center space-y-4">
        <Gift className="h-20 w-20 text-primary" />
        <p className="font-bold text-center">{t("Campaign not found")}</p>
        <LinkWrapper className="text-xs underline hover:no-underline" href='/campaigns'>{t("See all campaigns")}</LinkWrapper>
    </div>
</Widget.Content>
}

export const CampaignDetails: FC<{ campaignName: string; goBack: () => void }> = (props) => {
    return (
        <Widget goBack={props.goBack}>
            <CampaignDetailsComponent campaignName={props.campaignName} inlineBottomSpacing />
        </Widget>
    )
}
