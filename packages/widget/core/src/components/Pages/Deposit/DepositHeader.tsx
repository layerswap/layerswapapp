import { FC } from 'react';
import { useDepositStep } from './depositStepContext';
import { PanelHeaderView } from '@layerswap/ui-kit/internal';

const DepositHeader: FC<{
    title?: string;
    onClose?: () => void;
    onBack?: () => void;
}> = ({ title, onClose, onBack }) => {
    const { back, canGoBack, closeLocked } = useDepositStep();
    return (
        <PanelHeaderView
            title={title ?? 'Deposit'}
            canGoBack={canGoBack}
            showClose={!!onClose && !closeLocked}
            onBack={onBack ?? back}
            onClose={onClose}
        />
    );
};

export default DepositHeader;
