import { Statistics } from "@/lib/layerSwapApiClient";
import { chartFormatters, Kpis } from "@/lib/chartFormatters";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Skeleton } from "./ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from "./ui/chart";

const kpiList = [Kpis.Count, Kpis.Volume];

export type SwapStatistics = {
    date: string;
    Count: number;
    Volume: number;
};

const chartConfig = {
    Count: {
        label: "Count",
        color: "var(--chart-1)",
    },
    Volume: {
        label: "Volume",
        color: "var(--chart-2)",
    },
} satisfies ChartConfig;

export default function ChartView({
    statistics,
    isDataLoading,
}: {
    statistics?: Statistics[];
    isDataLoading: boolean;
}) {
    const [selectedKpi, setSelectedKpi] = useState<string>(kpiList[0]);

    const performance: SwapStatistics[] =
        statistics?.map((s) => ({
            date: s.label,
            Count: s.total_count,
            Volume: s.total_volume,
        })) || [{ date: "", Count: 0, Volume: 0 }];

    return (
        <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-1">
                        <h2 className="text-lg font-semibold"> Transactions </h2>
                        <HugeiconsIcon
                            icon={InformationCircleIcon}
                            className="size-4 text-muted-foreground"
                            aria-label="View transaction count and volume trends by day"
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Track your daily swap activity over time
                    </p>
                </div>
                <div className="shrink-0">
                    <Tabs value={selectedKpi} onValueChange={setSelectedKpi} className="w-full sm:w-auto">
                        <TabsList className="w-full sm:w-auto">
                            <TabsTrigger value={Kpis.Count} className="flex-1 sm:flex-initial">Count</TabsTrigger>
                            <TabsTrigger value={Kpis.Volume} className="flex-1 sm:flex-initial">Volume</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </div>
            {isDataLoading ? (
                <Skeleton className="h-56 mt-6 rounded-lg sm:h-72 sm:mt-8" />
            ) : (
                statistics ? (
                    <ChartContainer
                        config={chartConfig}
                        className="mt-6 aspect-auto h-56 w-full sm:mt-8 sm:h-72"
                    >
                        <AreaChart accessibilityLayer data={performance}>
                            <defs>
                                <linearGradient id="fillKpi" x1="0" y1="0" x2="0" y2="1">
                                    <stop
                                        offset="5%"
                                        stopColor={`var(--color-${selectedKpi})`}
                                        stopOpacity={0.4}
                                    />
                                    <stop
                                        offset="95%"
                                        stopColor={`var(--color-${selectedKpi})`}
                                        stopOpacity={0}
                                    />
                                </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="date"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                                minTickGap={32}
                                tick={{ fontSize: 11 }}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                                width={48}
                                tickFormatter={chartFormatters[selectedKpi]}
                                tick={{ fontSize: 11 }}
                            />
                            <ChartTooltip
                                cursor={false}
                                content={
                                    <ChartTooltipContent
                                        formatter={(value, name) => (
                                            <div className="flex w-full items-center justify-between gap-4">
                                                <span className="text-muted-foreground">
                                                    {chartConfig[name as keyof typeof chartConfig]
                                                        ?.label ?? name}
                                                </span>
                                                <span className="font-medium tabular-nums">
                                                    {chartFormatters[selectedKpi](Number(value))}
                                                </span>
                                            </div>
                                        )}
                                    />
                                }
                            />
                            <Area
                                dataKey={selectedKpi}
                                type="monotone"
                                fill="url(#fillKpi)"
                                stroke={`var(--color-${selectedKpi})`}
                                strokeWidth={2}
                            />
                        </AreaChart>
                    </ChartContainer>
                ) : <div className="mt-6 h-56 sm:mt-8 sm:h-72" />
            )}
        </>
    );
}
