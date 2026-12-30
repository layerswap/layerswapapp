import { FC } from 'react';
import { useCopyClipboard } from '@layerswap/utils/react';
import { SwapFormValues } from '../SwapFormValues';
import {
    DepositAddressFormButtonView,
    type DepositAddressFormButtonViewProps,
} from './DepositAddressFormButtonView';

type Props = Omit<
    DepositAddressFormButtonViewProps,
    'waitingForAddress' | 'copied' | 'onCopy'
> & { values: SwapFormValues; onCopied?: () => void };
const DepositAddressFormButton: FC<Props> = ({ values, onCopied, ...props }) => {
    const [copied, copy] = useCopyClipboard();
    return (
        <DepositAddressFormButtonView
            {...props}
            waitingForAddress={!values?.destination_address}
            copied={copied}
            onCopy={() => {
                if (!props.depositAddress) return;
                copy(props.depositAddress);
                onCopied?.();
            }}
        />
    );
};

export default DepositAddressFormButton;
