import type { ReactNode } from 'react';
import type { Exchange } from '@/Models/Exchange';
import Content from '@/components/Widget/Content';
import {
    RecipientAddressView,
    type RecipientPresentation,
} from '@/components/Common/RecipientAddressView';
import { SelectedRouteDisplay } from '@/components/Input/RoutePicker/Routes';
import type { SwapBasicData } from '@/lib/apiClients/layerSwapApiClient';
import { ImageWithFallback } from '@layerswap/ui-kit/internal';
import { DepositAddressInfoView } from '../../Form/DepositAddressForm/DepositAddressInfoView';
import { TransferNotes } from '../../Form/DepositAddressForm/ManualTransferCopy';

/** Read-only counterpart of the form's manual layout, for a swap that already exists. */
export function ManualTransferView({
    swapBasicData,
    depositAddress,
    addressUnavailable,
    copied,
    onCopy,
    recipient,
    recipientAddress,
    instructions,
    quoteDetails,
}: {
    swapBasicData: SwapBasicData;
    depositAddress?: string;
    addressUnavailable?: boolean;
    copied?: boolean;
    onCopy?: () => void;
    recipient?: RecipientPresentation;
    recipientAddress?: ReactNode;
    instructions?: ReactNode;
    quoteDetails?: ReactNode;
}) {
    const { source_exchange, source_network, source_token, destination_network, destination_token, destination_address } = swapBasicData;

    return (
        <Content>
            <div className="flex flex-col w-full gap-3">
                {source_exchange ? (
                    <Row label="From">
                        <ExchangeDisplay exchange={source_exchange} />
                    </Row>
                ) : null}
                <Row label="Send">
                    <Card>
                        <SelectedRouteDisplay route={source_network} token={source_token} placeholder="" hideChevron />
                    </Card>
                </Row>
                <Row label="Receive">
                    <Card>
                        <SelectedRouteDisplay route={destination_network} token={destination_token} placeholder="" hideChevron />
                    </Card>
                    <Card>
                        <RecipientAddressView address={destination_address} network={destination_network} variant="manual" {...recipient}>
                            {recipientAddress}
                        </RecipientAddressView>
                    </Card>
                </Row>
                {addressUnavailable ? null : (
                    <>
                        {instructions}
                        <DepositAddressInfoView
                            sourceNetwork={source_network}
                            depositAddress={depositAddress}
                            isCreatingSwap={!depositAddress}
                            copied={copied}
                            onCopy={onCopy}
                            quoteDetails={quoteDetails}
                        />
                        <TransferNotes exchange={source_exchange} />
                    </>
                )}
            </div>
        </Content>
    );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex items-center gap-2">
        <span className="w-24 shrink-0 text-sm text-secondary-text tracking-wide">{label}</span>
        <div className="flex-1 min-w-0 flex items-stretch gap-2">{children}</div>
    </div>
);

const Card = ({ children }: { children: ReactNode }) => (
    <div className="flex flex-1 min-w-0 items-center bg-secondary-500 rounded-xl px-3.5 py-3">{children}</div>
);

const ExchangeDisplay = ({ exchange }: { exchange: Exchange }) => (
    <Card>
        <ImageWithFallback src={exchange.logo} alt="" height="28" width="28" loading="eager" className="h-7 w-7 shrink-0 rounded-md object-contain" />
        <span className="ml-2 truncate text-base leading-5 font-medium text-primary-text">{exchange.display_name}</span>
    </Card>
);
