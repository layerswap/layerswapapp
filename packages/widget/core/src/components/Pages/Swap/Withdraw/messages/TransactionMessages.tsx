import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC } from "react"
import WalletMessage, { WalletUnknownError } from "./Message"
import { Address } from "@/lib/address/Address"
import type { AddressNetwork } from "@layerswap/utils"

const ConfirmActionMessage: FC = () => {
    const t = useTranslation()
    return <WalletMessage
        status="pending"
        header={t("Confirm in wallet")}
        details={t("Please confirm the transaction in your wallet")} />
}

const TransactionInProgressMessage: FC = () => {
    const t = useTranslation()
    return <WalletMessage
        status="pending"
        header={t("Transaction in progress")}
        details={t("Waiting for your transaction to be published")} />
}

const InsufficientFundsMessage: FC = () => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Insufficient funds")}
        details={t("The balance of the connected wallet is not enough")} />
}

const TransactionRejectedMessage: FC<{ isSignature?: boolean }> = ({ isSignature }) => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={isSignature ? t("Signing rejected") : t("Transaction rejected")}
        details={isSignature
            ? t("You've rejected the signing request in your wallet. Click “Try again” to open the prompt again.")
            : t("You've rejected the transaction in your wallet. Click “Try again” to open the prompt again.")} />
}

const DifferentAccountsNotAllowedError: FC<{ network: string }> = ({ network }) => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Action needed")}
        details={t("Transfers between {network} and other chains are only allowed within the same account. Please make sure you're using the same address on both source and destination.", { network })} />
}

const TransactionFailedMessage: FC = () => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Transaction failed")}
        details={t("Transfer failed or terminated")} />
}

const TransactionExpiredMessage: FC = () => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Transfer details expired")}
        details={t("Refresh the transfer details and try again")} />
}

const WalletMismatchMessage: FC<{ address: string; network: AddressNetwork; details?: string }> = ({ address, network, details }) => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Account mismatch")}
        details={details ?? t("Select {address} in your wallet, then try again", { address: new Address(address, network).toShortString() })} />
}

const SwapErrorMessage: FC<{ message?: string }> = ({ message }) => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={t("Something went wrong")}
        details={message || t("Our team is informed and is now investigating the issue. Please try again later.")} />
}

const GaslessUnavailableMessage: FC<{ message?: string }> = ({ message }) => {
    const t = useTranslation()
    return <WalletMessage
        status="error"
        header={message ? t("Gasless deposit failed") : t("Gasless transfer unavailable")}
        details={message || t("Gasless transfers aren't available for this route right now. Switch to a standard transfer to continue — you'll pay the network fee yourself.")} />
}

const UnexpectedErrorMessage: FC<{ message?: string }> = () => {
    return <WalletUnknownError />
}

export const ActionMessages = {
    ConfirmActionMessage,
    TransactionInProgressMessage,
    InsufficientFundsMessage,
    TransactionRejectedMessage,
    WalletMismatchMessage,
    TransactionFailedMessage,
    TransactionExpiredMessage,
    SwapErrorMessage,
    GaslessUnavailableMessage,
    UnexpectedErrorMessage,
    DifferentAccountsNotAllowedError
}
