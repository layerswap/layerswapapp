import StatisticsChartView from "@/components/statistics-bar-chart";
import ChartView from "@/components/swap-statistics-chart";
import CopyButton from "@/components/ui/copy-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettingsState } from "@/context/settings";
import { apiClient, App, HasSwaps, Statistics, TotalSwaps } from "@/lib/layerSwapApiClient";
import { cn, ShortenAddress } from "@/lib/utils";
import { ApiResponse } from "@/models/ApiResponse";
import { Version, useVersionStore } from "@/stores/versionStore";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import AppOnboarding from "@/components/pages-components/app/app-onboarding";
import { useMemo, useState } from "react";
import useSWR from "swr";

type DateRangeValue = {
    from: Date;
    to: Date;
    selectValue: string;
};

const formatDate = (date: Date) => Date.parse(date.toString()) / 1000;

const Dashboard = () => {
    const { organization, app: appFromSettings } = useSettingsState();
    const appBasePath = `/organizations/${organization?.id}/apps/${appFromSettings?.id}`;
    const { data: appData, isLoading: isAppLoading } = useSWR<ApiResponse<App>>(
        appFromSettings && appBasePath,
        apiClient.fetcher
    );
    const app = appData?.data;

    const rangeOptions = useMemo(() => {
        const now = new Date();
        return [
            {
                name: "Today",
                value: "today",
                from: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0),
            },
            {
                name: "Last 7 days",
                value: "week",
                from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7),
            },
            {
                name: "Last 30 days",
                value: "month",
                from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30),
            },
            {
                name: "Month to Date",
                value: "mtd",
                from: new Date(now.getFullYear(), now.getMonth(), 1),
            },
            {
                name: "Year to Date",
                value: "ytd",
                from: new Date(now.getFullYear(), 0, 1),
            },
            {
                name: "All",
                value: "all",
                from: new Date(1970, 0, 1),
            },
        ];
    }, []);

    const [dateRange, setDateRange] = useState<DateRangeValue>({
        from: rangeOptions[1].from,
        to: new Date(),
        selectValue: "week",
    });

    const handleRangeChange = (value: string) => {
        const option = rangeOptions.find((o) => o.value === value);
        if (!option) return;
        setDateRange({ from: option.from, to: new Date(), selectValue: value });
    };

    const version = useVersionStore((state) => state.version);
    const setVersion = useVersionStore((state) => state.setVersion);
    const apiKey =
        version === Version.Prod ? app?.api_key : app?.sandbox_api_key;

    const { data: hasSwapsData, isLoading: isHasSwapsLoading } = useSWR<
        ApiResponse<HasSwaps>
    >(
        organization &&
        appFromSettings &&
        `${appBasePath}/swaps/has_swaps`,
        apiClient.fetcher
    );

    const hasAnySwaps = hasSwapsData?.data?.has_swaps ?? false;
    const isEmptyCheckLoading = isHasSwapsLoading;

    const { data: totalSwaps, isLoading: isTotalSwapsLoading } = useSWR<
        ApiResponse<TotalSwaps>
    >(
        hasAnySwaps &&
        dateRange.from &&
        dateRange.to &&
        version &&
        `${appBasePath}/swaps/statistics?from=${formatDate(dateRange.from)}&to=${formatDate(dateRange.to)}&version=${version}`,
        apiClient.fetcher
    );
    const { data: swapStatistics, isLoading: isSwapStatisticsLoading } = useSWR<
        ApiResponse<Statistics[]>
    >(
        hasAnySwaps &&
        dateRange.from &&
        dateRange.to &&
        version &&
        `${appBasePath}/charts/swap_statistics?from=${formatDate(dateRange.from)}&to=${formatDate(dateRange.to)}&version=${version}`,
        apiClient.fetcher
    );
    const { data: layersStatistics, isLoading: isLayersDataLoading } = useSWR<
        ApiResponse<Statistics[]>
    >(
        hasAnySwaps &&
        dateRange.from &&
        dateRange.to &&
        version &&
        `${appBasePath}/swaps/charts/layer_statistics?from=${formatDate(dateRange.from)}&to=${formatDate(dateRange.to)}&version=${version}`,
        apiClient.fetcher
    );

    if (isAppLoading || isEmptyCheckLoading) return <LoadingFallback isLoading />;

    const isSandbox = version === Version.Sandbox;

    return (
        <div>
            {hasAnySwaps && (
                <div className="mb-5 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline-last sm:justify-between sm:gap-4">
                        <div className="min-w-0 truncate text-xl font-medium tracking-tight sm:text-2xl">
                            {appFromSettings?.display_name}
                        </div>
                        <Card size="sm" className="w-full shrink-0 gap-0 py-1.5 sm:w-auto sm:py-2">
                            <CardContent className="flex items-center gap-2.5 sm:gap-3">
                                <span
                                    className={cn(
                                        "h-2 w-2 shrink-0 rounded-full",
                                        isSandbox ? "bg-amber-500" : "bg-emerald-500"
                                    )}
                                    aria-label={isSandbox ? "Testnet" : "Mainnet"}
                                />
                                <span className="text-xs text-muted-foreground shrink-0">
                                    API key
                                </span>
                                <CopyButton
                                    toCopy={apiKey || ""}
                                    iconHeight={16}
                                    iconWidth={16}
                                    className="min-w-0 font-mono text-sm"
                                >
                                    <span className="truncate">{ShortenAddress(apiKey || "")}</span>
                                </CopyButton>
                            </CardContent>
                        </Card>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3">
                        <Tabs
                            value={version}
                            onValueChange={(v) => {
                                setVersion(v as Version);
                            }}
                            className="flex-1 sm:flex-initial"
                        >
                            <TabsList className="w-full sm:w-auto">
                                <TabsTrigger disabled={!version} value={Version.Prod} className="flex-1 sm:flex-initial">
                                    Mainnet
                                </TabsTrigger>
                                <TabsTrigger disabled={!version} value={Version.Sandbox} className="flex-1 sm:flex-initial">
                                    Testnet
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Select
                            value={dateRange.selectValue}
                            onValueChange={handleRangeChange}
                        >
                            <SelectTrigger className="flex-1 min-w-0 sm:flex-initial sm:w-fit sm:min-w-40">
                                <SelectValue placeholder="Select range" />
                            </SelectTrigger>
                            <SelectContent>
                                {rangeOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            )}
            {!hasAnySwaps ? (
                <AppOnboarding
                    apiKey={app?.api_key}
                    sandboxApiKey={app?.sandbox_api_key}
                />
            ) : (
                <div className="space-y-4 sm:space-y-6 mb-5">
                    <div className="grid grid-cols-2 gap-3 mt-4 sm:gap-6 sm:mt-6 lg:grid-cols-2">
                        <Card className="sm:gap-6 sm:py-6">
                            <CardContent>
                                <p className="text-xs sm:text-sm text-muted-foreground">Total Count</p>
                                {isTotalSwapsLoading ? (
                                    <Skeleton className="h-8 w-16 rounded-lg mt-1 sm:h-9 sm:w-20" />
                                ) : (
                                    <p className="text-xl sm:text-2xl md:text-3xl font-semibold truncate mt-1">
                                        {totalSwaps?.data?.total_count}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                        <Card className="sm:gap-6 sm:py-6">
                            <CardContent>
                                <p className="text-xs sm:text-sm text-muted-foreground">Total Volume</p>
                                {isTotalSwapsLoading ? (
                                    <Skeleton className="h-8 w-16 rounded-lg mt-1 sm:h-9 sm:w-20" />
                                ) : (
                                    <p className="text-xl sm:text-2xl md:text-3xl font-semibold truncate mt-1">
                                        $ {totalSwaps?.data?.total_volume.toLocaleString()}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                    {
                        dateRange.selectValue !== 'today' ?
                            <Card>
                                <CardContent>
                                    <ChartView
                                        statistics={swapStatistics?.data}
                                        isDataLoading={isSwapStatisticsLoading}
                                    />
                                </CardContent>
                            </Card>
                            : null
                    }
                    <StatisticsChartView
                        statistics={layersStatistics?.data}
                        isDataLoading={isLayersDataLoading}
                    />
                </div>
            )}
        </div>
    );
};

export default Dashboard;
