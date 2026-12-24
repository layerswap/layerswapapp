import { Statistics } from "@/lib/layerSwapApiClient";
import { chartFormatters, Kpis } from "@/lib/chartFormatters";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Skeleton } from "./ui/skeleton";
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from "./ui/chart";

type StatisticsData = {
    name: string;
    Count: number;
    Volume: number;
};

const countConfig = {
    Count: {
        label: "Count",
        color: "var(--chart-1)",
    },
} satisfies ChartConfig;

const volumeConfig = {
    Volume: {
        label: "Volume",
        color: "var(--chart-3)",
    },
} satisfies ChartConfig;

export default function StatisticsChartView({
    statistics,
    isDataLoading,
}: {
    statistics?: Statistics[];
    isDataLoading: boolean;
}) {
    const cleanNetworkName = (name: string): string => name.split("_")[0];

    const data: StatisticsData[] =
        statistics
            ?.map((s) => ({
                name: cleanNetworkName(s.label),
                Count: s.total_count,
                Volume: s.total_volume,
            }))
            .sort((a, b) => b.Count - a.Count)
            .slice(0, 12) || [{ name: "", Count: 0, Volume: 0 }];

    const dataSortedByVolume: StatisticsData[] =
        statistics
            ?.map((s) => ({
                name: cleanNetworkName(s.label),
                Count: s.total_count,
                Volume: s.total_volume,
            }))
            .sort((a, b) => b.Volume - a.Volume)
            .slice(0, 12) || [{ name: "", Count: 0, Volume: 0 }];

    return (
        <div className="grid grid-cols-1 gap-4 mt-4 sm:gap-6 sm:mt-6 lg:grid-cols-2">
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-1">
                        <h2 className="text-lg font-semibold"> Transaction Count </h2>
                        <HugeiconsIcon
                            icon={InformationCircleIcon}
                            className="size-4 text-muted-foreground"
                            aria-label="Distribution of transaction count across networks and exchanges"
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Breakdown by network &amp; exchange
                    </p>
                </CardHeader>
                <CardContent>
                    {isDataLoading ? (
                        <Skeleton className="h-72 rounded-lg sm:h-96" />
                    ) : (
                        statistics ? (
                            <ChartContainer
                                config={countConfig}
                                className="aspect-auto h-72 w-full sm:h-96"
                            >
                                <BarChart
                                    accessibilityLayer
                                    data={data}
                                    layout="vertical"
                                    margin={{ left: 4, right: 8 }}
                                >
                                    <CartesianGrid horizontal={false} />
                                    <XAxis
                                        type="number"
                                        tickLine={false}
                                        axisLine={false}
                                        tickFormatter={chartFormatters[Kpis.Count]}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <YAxis
                                        dataKey="name"
                                        type="category"
                                        tickLine={false}
                                        axisLine={false}
                                        width={90}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <ChartTooltip
                                        cursor={false}
                                        content={<ChartTooltipContent />}
                                    />
                                    <Bar dataKey="Count" fill="var(--color-Count)" radius={4} />
                                </BarChart>
                            </ChartContainer>
                        ) : <div className="h-72 sm:h-96" />
                    )}
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-1">
                        <h2 className="text-lg font-semibold"> Transaction Volume </h2>
                        <HugeiconsIcon
                            icon={InformationCircleIcon}
                            className="size-4 text-muted-foreground"
                            aria-label="Distribution of transaction volume across networks and exchanges"
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Breakdown by network &amp; exchange
                    </p>
                </CardHeader>
                <CardContent>
                    {isDataLoading ? (
                        <Skeleton className="h-96 rounded-lg" />
                    ) : (
                        statistics ? (
                            <ChartContainer
                                config={volumeConfig}
                                className="aspect-auto h-96 w-full"
                            >
                                <BarChart
                                    accessibilityLayer
                                    data={dataSortedByVolume}
                                    layout="vertical"
                                    margin={{ left: 4, right: 8 }}
                                >
                                    <CartesianGrid horizontal={false} />
                                    <XAxis
                                        type="number"
                                        tickLine={false}
                                        axisLine={false}
                                        tickFormatter={chartFormatters[Kpis.Volume]}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <YAxis
                                        dataKey="name"
                                        type="category"
                                        tickLine={false}
                                        axisLine={false}
                                        width={90}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <ChartTooltip
                                        cursor={false}
                                        content={<ChartTooltipContent />}
                                    />
                                    <Bar dataKey="Volume" fill="var(--color-Volume)" radius={4} />
                                </BarChart>
                            </ChartContainer>
                        ) : <div className="h-96" />
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
