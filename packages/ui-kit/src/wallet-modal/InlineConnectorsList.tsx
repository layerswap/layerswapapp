import type { ReactNode } from "react"
import { ConnectorsList, type ConnectorsListProps } from "./ConnectorsList"

/** The size the connect screens take when they sit inline in a panel, as in the deposit flow. */
export function InlineConnectorsFrame({ children }: { children: ReactNode }) {
    return (
        <div className="openpicker flex flex-col min-h-0 w-full h-[373px]">
            {children}
        </div>
    )
}

/** `ConnectorsList` sized to sit inline in a panel. */
export function InlineConnectorsList(props: ConnectorsListProps) {
    return (
        <InlineConnectorsFrame>
            <ConnectorsList {...props} />
        </InlineConnectorsFrame>
    )
}
