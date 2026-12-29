import { FC } from "react";
import { ChevronDown, Wallet } from "lucide-react";
import { AddressIcon, WalletIconView } from "@layerswap/ui-kit/internal";
import Address from "@/components/Input/Address";
import { AddressTriggerProps } from "@/components/Input/Address/AddressPicker";
import { Address as AddressClass } from "@/lib/address/Address";
import { Partner } from "@/Models/Partner";
import { useAddressName } from "@/stores/addressBookStore";

/** Recipient half of the Receive row: paste, address book or a connected wallet. */
const RecipientPicker: FC<{ partner: Partner | undefined }> = ({ partner }) => (
    <Address partner={partner}>
        {props => <RecipientTrigger {...props} />}
    </Address>
);

const RecipientTrigger: FC<AddressTriggerProps> = ({ addressItem, connectedWallet, destination }) => {
    const savedName = useAddressName(addressItem?.address, destination);
    const address = addressItem && destination ? new AddressClass(addressItem.address, destination) : undefined;
    const shortAddress = address?.toShortString();
    const walletName = connectedWallet?.displayName?.split("-")[0];

    return (
        <div className="w-full bg-secondary-500 hover:bg-secondary-400/70 rounded-xl pl-3.5 pr-0 py-3 transition-colors flex items-center">
            <div className="inline-flex items-center justify-center rounded-lg h-7 w-7 overflow-hidden shrink-0 bg-secondary-400 text-primary-text">
                {connectedWallet ? (
                    <WalletIconView wallet={connectedWallet} className="h-7 w-7" size={28} />
                ) : address ? (
                    <AddressIcon address={address.full} size={28} network={destination} />
                ) : (
                    <Wallet className="h-4 w-4 text-secondary-text" />
                )}
            </div>
            <div className="ml-2 flex flex-col grow overflow-hidden min-w-0 text-left">
                <p className={`text-base leading-5 font-medium truncate ${address ? "text-primary-text" : "text-secondary-text"}`}>
                    {address ? (savedName ?? shortAddress) : "Add address"}
                </p>
                <p className="text-secondary-text text-sm font-normal leading-4 truncate whitespace-nowrap">
                    {address ? (savedName ? shortAddress : walletName ?? "Recipient") : "Paste or connect"}
                </p>
            </div>
            <span className="ml-auto px-2 pointer-events-none text-primary-text shrink-0">
                <ChevronDown className="h-4 w-4 text-secondary-text" aria-hidden="true" />
            </span>
        </div>
    );
};

export default RecipientPicker;
