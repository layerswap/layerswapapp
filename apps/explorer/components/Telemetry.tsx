"use client"

import { TelemetryExperience } from "@layerswap/telemetry/react";
import { usePathname } from "next/navigation";
import { explorerRoute, telemetry } from "@/lib/telemetry";

export default function Telemetry() {
    const pathname = usePathname() ?? "/";
    return <TelemetryExperience telemetry={telemetry} route={explorerRoute(pathname)} navigationKey={pathname} />
}
