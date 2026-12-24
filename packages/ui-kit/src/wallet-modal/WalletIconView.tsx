'use client'
import AddressIcon from "../address/address-icon";
import WalletIconPresentation, { type WalletIconPresentationProps } from "./WalletIconPresentation";

const WalletIconView = (props: Omit<WalletIconPresentationProps, 'addressIcon'>) => (
    <WalletIconPresentation
        {...props}
        addressIcon={props.wallet.address && <AddressIcon address={props.wallet.address} size={props.size ?? 24} className={props.className} />}
    />
)

export default WalletIconView
