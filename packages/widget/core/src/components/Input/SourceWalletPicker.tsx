import { useFormikContext } from "formik";
import { FC, useCallback, useState } from "react";
import useWallet from "@/hooks/useWallet";
import { useProvidersConnectReady } from "@layerswap/wallet-core";
import { ChevronDown } from "lucide-react";
import { SelectAccountProps } from "@layerswap/wallet-core/types";
import { WalletIcon } from "@layerswap/ui-kit/internal";
import { WalletIconView } from "@layerswap/ui-kit/internal";
import SubmitButton from "@/components/Buttons/submitButton";
import { useConnectModal } from "@/components/Wallet/WalletModal";
import { SourceWalletDrawer } from "@/components/Wallet/WalletComponents/SourceWalletDrawer";
import { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import { useSelectedAccount, useSelectSwapAccount } from "@/context/swapAccounts";
import { useNamedAddress } from "@/stores/addressBookStore";

import { FundingPill } from "./FundingPicker";
import ManualTransferOption from "./ManualTransferOption";
import { useInitialSettings } from "@/context/settings";
import { manualTransferAvailable } from "@/helpers/manualTransferAvailable";

type SourceWalletPickerProps = {
    hideManualTransfer?: boolean;
}

const SourceWalletPicker: FC<SourceWalletPickerProps> = ({ hideManualTransfer }) => {
    const [openModal, setOpenModal] = useState<boolean>(false)

    const {
        values,
        setFieldValue
    } = useFormikContext<SwapFormValues>();

    const initialSettings = useInitialSettings();
    const canTransferManually = !hideManualTransfer && manualTransferAvailable(values, initialSettings);
    const source_token = values.fromAsset
    const selectSourceAccount = useSelectSwapAccount("from");

    const { provider } = useWallet(values.from, "withdrawal")
    const selectedSourceAccount = useSelectedAccount("from", values.from?.name);
    const sourceLabel = useNamedAddress(selectedSourceAccount?.address, values.from)

    const { selectedConnector, selectedMultiChainConnector } = useConnectModal()

    const handleWalletChange = () => {
        setOpenModal(true)
    }

    const handleSelectWallet = useCallback((props?: SelectAccountProps) => {
        if (props) {
            selectSourceAccount({
                id: props.walletId,
                address: props.address,
                providerName: props.providerName
            })
            setFieldValue('depositMethod', 'wallet')
        }
        else {
            setFieldValue('depositMethod', 'deposit_address')
        }
        setOpenModal(false)
    }, [provider, setFieldValue, selectSourceAccount])

    if (!selectedSourceAccount?.address && !hideManualTransfer)
        return <FundingPill />

    if (!values.from || !source_token)
        return <></>

    return <>
        <span>
            {
                selectedSourceAccount?.address &&
                    <button type="button" onClick={handleWalletChange} className="rounded-lg flex items-center space-x-2 text-sm hover:bg-secondary-400 py-1 pl-2 pr-2 outline-hidden">
                        <div className="rounded-lg flex space-x-1 items-center">
                            <div className="inline-flex items-center relative px-0.5">
                                <WalletIconView wallet={selectedSourceAccount} className="w-4 h-4" size={16} />
                            </div>
                            <div className="text-secondary-text truncate max-w-[90px]">{sourceLabel}</div>
                            <div className="w-4 h-4 items-center flex text-secondary-text">
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            </div>
                        </div>
                    </button>
            }
        </span>
        <SourceWalletDrawer
            network={values.from}
            token={source_token}
            show={openModal}
            setShow={setOpenModal}
            header="Select swap method"
            onSelect={handleSelectWallet}
            selectedDepositMethod={values.depositMethod}
            snapClassName="pb-4 flex flex-col gap-2"
            listClassName="w-full"
        >
            {canTransferManually && !selectedConnector && !selectedMultiChainConnector ? (
                <ManualTransferOption onSelect={() => handleSelectWallet()} />
            ) : null}
        </SourceWalletDrawer>
    </>
}

export const FormSourceWalletButton: FC<{ isDisabled?: boolean }> = ({ isDisabled }) => {
    const [openModal, setOpenModal] = useState(false);
    const { values, setFieldValue } = useFormikContext<SwapFormValues>();
    const initialSettings = useInitialSettings();
    const { provider } = useWallet(values.from, 'withdrawal');
    const { connect } = useConnectModal();
    const providersReady = useProvidersConnectReady();
    const selectSourceAccount = useSelectSwapAccount("from");
    const canTransferManually = manualTransferAvailable(values, initialSettings);
    const availableWallets = provider?.connectedWallets?.filter(wallet => !wallet.isNotAvailable) || [];
    const canSelectWallet = !!availableWallets.length && !!values.from && !!values.fromAsset;
    const actionLabel = canSelectWallet ? 'Select wallet' : 'Connect wallet';

    const handleSelectWallet = (account: SelectAccountProps) => {
        selectSourceAccount({
            address: account.address,
            id: account.walletId,
            providerName: account.providerName,
        });
        setFieldValue('depositMethod', 'wallet');
        setOpenModal(false);
    };

    const handleManualTransfer = () => {
        setFieldValue('depositMethod', 'deposit_address');
        setOpenModal(false);
    };

    const handleOpen = async () => {
        if (canSelectWallet) {
            setOpenModal(true);
            return;
        }
        const result = await connect(provider);
        if (result && (!values.from || result.withdrawalSupportedNetworks?.includes(values.from.name))) {
            handleSelectWallet({ address: result.address, walletId: result.id, providerName: result.providerName });
        }
    };

    return <>
        <SubmitButton
            onClick={handleOpen}
            type="button"
            data-attr="connect-wallet"
            data-ls-action="connect_wallet"
            icon={<WalletIcon className="h-6 w-6" strokeWidth={2} />}
            isDisabled={isDisabled || !providersReady}
        >
            {actionLabel}
        </SubmitButton>
        {/* Hiding the source also hides the funding picker, so the option moves here. */}
        {canTransferManually && initialSettings.hideFrom && values.from ? (
            <SubmitButton
                onClick={handleManualTransfer}
                type="button"
                buttonStyle="secondary"
                data-ls-action="select_manual_transfer"
                isDisabled={isDisabled}
            >
                <span>Transfer manually</span>
            </SubmitButton>
        ) : null}
        <SourceWalletDrawer
            network={values.from}
            token={values.fromAsset}
            show={openModal}
            setShow={setOpenModal}
            header={actionLabel}
            onSelect={handleSelectWallet}
            selectedDepositMethod={values.depositMethod}
            snapClassName="space-y-2 pb-3"
        >
            {canTransferManually ? <ManualTransferOption onSelect={handleManualTransfer} /> : null}
        </SourceWalletDrawer>
    </>;
};

export default SourceWalletPicker;
