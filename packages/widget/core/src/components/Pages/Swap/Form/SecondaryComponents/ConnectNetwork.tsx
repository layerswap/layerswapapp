import { useTranslation } from "@layerswap/ui-kit/localization"
import SubmitButton from '../../../../Buttons/submitButton';
import { Link } from 'lucide-react';
import { FC } from 'react';

type Props = {
    NetworkDisplayName: string;
    AppURL: string;
}

const ConnectNetwork: FC<Props> = ({ NetworkDisplayName, AppURL }) => {
    const t = useTranslation();
    const connectButtonIcon = <Link className='h-5 w-5'></Link>

    return (
        <div className="relative inset-0 flex flex-col overflow-y-auto styled-scroll">
            <div className="relative min-h-full items-center justify-center pt-0 text-center">
                <h3 className='mb-4 pt-2 text-xl text-center md:text-left font-roboto text-secondary-text font-semibold'>
                    <p className='mb-10 pt-2 text-base text-center md:text-left font-roboto text-pink-primary-300 font-light'>
                        {t("{network} account with the provided address does not exist. To create one, go to {network} and connect your wallet.", { network: NetworkDisplayName })}
                    </p>
                </h3>

                <div className="mt-3 sm:mt-6 text-primary-text text-sm">
                    <SubmitButton icon={connectButtonIcon} isDisabled={false} isSubmitting={false} onClick={() => window.open(AppURL, '_blank')}>
                        {t("Connect")}
                    </SubmitButton>
                </div>
            </div>
        </div>
    )
}

export default ConnectNetwork;