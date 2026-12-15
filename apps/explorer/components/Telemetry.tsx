"use client"

import { TelemetryExperience } from "@layerswap/telemetry/react";
import { usePathname } from "next/navigation";
import { explorerRoute, telemetry } from "@/lib/telemetry";

export default function Telemetry() {
    return <TelemetryExperience telemetry={telemetry} route={explorerRoute(usePathname() ?? "/")} />
}
