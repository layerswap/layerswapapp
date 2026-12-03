import InfoIcon from '@/components/Icons/InfoIcon';
import { ErrorDisplay } from '../../Form/SecondaryComponents/validationError/ErrorDisplay';
import { ICON_CLASSES_WARNING } from '../../Form/SecondaryComponents/validationError/constants';

export function AmountRevisionNotice({ message }: { message: string }) {
    return (
        <ErrorDisplay
            icon={<InfoIcon className={ICON_CLASSES_WARNING} />}
            title="Amount updated"
            message={message}
        />
    );
}
