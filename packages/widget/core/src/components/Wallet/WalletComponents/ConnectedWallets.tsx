import { useTranslation } from "@layerswap/ui-kit/localization"
import { WalletsHeaderView } from './WalletsHeaderView';
import { WalletHeaderIcon } from '@/components/Widget/WidgetNavigationView';
import { type Wallet } from '@layerswap/widget-types';
import { ConnectButton, WalletsIcons, ConnectWalletCtaView, ConnectedWalletsTriggerView } from "@layerswap/ui-kit/internal";
import useWallet from "@/hooks/useWallet"
import { useState } from "react"
import WalletsList from "./WalletsList"
import { VaulDrawer } from "@layerswap/ui-kit/internal"
import { useLabeledAddress } from "@/stores/addressBookStore"

export const WalletsHeader = () => {
    const { wallets } = useWallet()

    if (wallets.length > 0) {
        return (
            <WalletsHeaderWalletsList wallets={wallets} />
        )
    }

    return <WalletsHeaderView connectButton={<ConnectButton><WalletHeaderIcon /></ConnectButton>} />;
}

const WalletsHeaderWalletsList = ({ wallets }: { wallets: Wallet[] }) => {
    const t = useTranslation();
    const [openModal, setOpenModal] = useState<boolean>(false)
    return <>
        <WalletsHeaderView wallets={wallets} icons={<WalletsIcons wallets={wallets} />} onManage={() => setOpenModal(true)} />
        <VaulDrawer
            show={openModal}
            setShow={setOpenModal}
            header={t("Connected wallets")}
            modalId="connectedWallets"
        >
            <VaulDrawer.Snap id="item-1">
                <WalletsList wallets={wallets} />
            </VaulDrawer.Snap>
        </VaulDrawer>
    </>
}

export const WalletsMenu = () => {
    const { wallets } = useWallet()

    if (wallets.length > 0) {
        return (
            <WalletsMenuWalletsList wallets={wallets} />
        )
    }

    return (
        <ConnectButton>
            <ConnectWalletCtaView />
        </ConnectButton>
    )
}

const WalletsMenuWalletsList = ({ wallets }: { wallets: Wallet[] }) => {
    const t = useTranslation();
    const wallet = wallets[0]
    const [openModal, setOpenModal] = useState<boolean>(false)
    const labeledAddress = useLabeledAddress(wallet?.address, null, wallet?.providerName)

    return <>
        <ConnectedWalletsTriggerView wallets={wallets} label={labeledAddress} onClick={() => setOpenModal(true)} />
        <VaulDrawer
            show={openModal}
            setShow={setOpenModal}
            header={t("Connected wallets")}
            modalId="connectedWallets"
        >
            <VaulDrawer.Snap id="item-1">
                <WalletsList wallets={wallets} />
            </VaulDrawer.Snap>
        </VaulDrawer>
    </>
}
