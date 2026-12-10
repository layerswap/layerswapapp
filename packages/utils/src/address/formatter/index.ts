import { addressUtilsResolver } from "@/address/instance";
import type { AddressNetwork } from "@/types";

type AddressFormatProps = {
    address: string;
    network?: AddressNetwork | null;
    providerName?: string
}

export function addressFormat(props: AddressFormatProps): string {
    const { address, network, providerName } = props
    try {
        return addressUtilsResolver.addressFormat({ address, network, providerName });
    } catch (err) {
        return address
    }
}