'use client'
import { Gift } from "lucide-react";
import { FC } from "react";
import type { ApiResponse } from "@layerswap/widget-types";
import LayerSwapApiClient, { Campaign } from "@/lib/apiClients/layerSwapApiClient";
import useSWR from 'swr'
import { Widget } from "@/components/Widget/Index";
import { ImageWithFallback } from "@layerswap/ui-kit/components";

export const CampaignsComponent = ({ onCampaignSelect }: { onCampaignSelect: (campaign: Campaign) => void }) => {

    const apiClient = new LayerSwapApiClient()
    const { data: campaignsData, isLoading } = useSWR<ApiResponse<Campaign[]>>('/campaigns', apiClient.fetcher)
    const campaigns = campaignsData?.data

    const sortedCampaigns = campaigns?.sort((a, b) => {
        const dateA = new Date(a.end_date).getTime();
        const dateB = new Date(b.end_date).getTime();
        return dateA - dateB;
    });

    const activeCampaigns = sortedCampaigns?.filter(IsCampaignActive) || []
    const inactiveCampaigns = sortedCampaigns?.filter(c => !IsCampaignActive(c)) || []

    return (
        <>
            <Widget.Content>
                {!isLoading ?
                    <div className="space-y-5 h-full w-full text-primary-text sm:min-h-[350px]">
                        <div className="space-y-2">
                            <p className="font-bold text-left leading-5">Campaigns</p>
                            <div className="bg-secondary-500 divide-y divide-secondary-500 rounded-lg shadow-lg border border-secondary-500 hover:border-secondary-400 transition duration-200">
                                <div className="p-3 space-y-4">
                                    {
                                        activeCampaigns.length > 0 ?
                                            activeCampaigns.map(c =>
                                                <CampaignItem
                                                    onCampaignSelect={onCampaignSelect}
                                                    campaign={c}
                                                    key={c.id}
                                                />)
                                            :
                                            <div className="flex flex-col items-center justify-center space-y-2 w-full">
                                                <Gift className="h-10 w-10 text-primary" />
                                                <p className="font-bold text-center">There are no active campaigns right now</p>
                                            </div>
                                    }
                                </div>
                            </div>
                        </div>
                        {
                            inactiveCampaigns.length > 0 &&
                            <div className="space-y-2">
                                <p className="font-bold text-left leading-5">Old campaigns</p>
                                <div className="bg-secondary-500 divide-y divide-secondary-500 rounded-lg shadow-lg border border-secondary-500 hover:border-secondary-400 transition duration-200">
                                    <div className="p-3 dpsv flex flex-col space-y-4">
                                        {inactiveCampaigns?.map(c =>
                                            <CampaignItem
                                                onCampaignSelect={onCampaignSelect}
                                                campaign={c}
                                                key={c.id}
                                            />)}
                                    </div >
                                </div >
                            </div >
                        }
                    </div >
                    :
                    <div className="space-y-5 h-full w-full text-primary-text sm:min-h-[350px]" aria-busy="true">
                        <div className="space-y-2">
                            <p className="font-bold text-left leading-5">Campaigns</p>
                            <div className="bg-secondary-500 divide-y divide-secondary-500 rounded-lg shadow-lg border border-secondary-500 animate-pulse">
                                <div className="p-3 space-y-4">
                                    <div className="flex justify-between items-center h-6">
                                        <span className="flex items-center gap-1">
                                            <span className="h-5 w-5 rounded-md bg-secondary-400" />
                                            <span className="h-4 w-40 rounded-sm bg-secondary-400" />
                                        </span>
                                        <span className="h-3.5 w-20 rounded-sm bg-secondary-400" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                }
            </Widget.Content>
        </>
    )
}
type CampaignProps = {
    campaign: Campaign,
    onCampaignSelect: (campaign: Campaign) => void
}
const CampaignItem: FC<CampaignProps> = ({ campaign, onCampaignSelect }) => {

    const campaignDaysLeft = ((new Date(campaign.end_date).getTime() - new Date().getTime()) / 86400000).toFixed()
    const campaignIsActive = IsCampaignActive(campaign)

    return <div
        onClick={() => onCampaignSelect(campaign)}
        className="flex justify-between items-center">
        <span className="flex items-center gap-1 hover:opacity-70 active:scale-90 duration-200 transition-all">
            <span className="h-5 w-5 relative">
                {(campaign.logo_url || campaign.network.logo) && <ImageWithFallback
                    src={(campaign.logo_url || campaign.network.logo) as string}
                    alt="Project Logo"
                    height="40"
                    width="40"
                    loading="eager"
                    className="rounded-md object-contain" />}
            </span>
            <span className="font-semibold text-base text-left flex items-center">{campaign?.display_name} </span>
        </span>
        {
            campaignIsActive &&
            <span className="text-primary-text-tertiary text-right text-sm">
                {campaignDaysLeft} days left
            </span>
        }
    </div>
}

function IsCampaignActive(campaign: Campaign) {
    const now = new Date()
    return (new Date(campaign?.end_date).getTime() > now.getTime())
}

export const Campaigns: FC<{ hideMenu?: boolean; goBack: () => void, onCampaignSelect: (campaign: Campaign) => void }> = (props) => {
    return (
        <Widget goBack={props.goBack} hideMenu={props.hideMenu}>
            <CampaignsComponent onCampaignSelect={props.onCampaignSelect} />
        </Widget>
    )
}