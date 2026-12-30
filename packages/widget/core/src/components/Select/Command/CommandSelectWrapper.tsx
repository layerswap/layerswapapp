import { useTranslation } from "@layerswap/ui-kit/localization"
import { useCallback, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ISelectMenuItem, SelectMenuItem } from '../Shared/Props/selectMenuItem'
import CommandSelect, { SelectMenuItemGroup, type ModalHeight } from './commandSelect'
import { ImageWithFallback } from "@layerswap/ui-kit/internal";

type CommandSelectWrapperProps = {
    setValue: (value: ISelectMenuItem) => void;
    values: ISelectMenuItem[];
    value?: ISelectMenuItem;
    placeholder: string;
    searchHint: string;
    disabled: boolean;
    valueGrouper: (values: ISelectMenuItem[]) => SelectMenuItemGroup[];
    groupedCurrencies?: SelectMenuItemGroup[];
    isLoading: boolean;
    modalHeight?: ModalHeight;
    valueDetails?: React.ReactNode;
    exchangeDetails?: React.ReactNode;
    modalContent?: React.ReactNode;
    direction?: string;
    header?: string;
    walletComp?: React.ReactNode;
}

export default function CommandSelectWrapper<T>({
    setValue,
    value,
    disabled,
    placeholder,
    searchHint,
    values,
    valueGrouper,
    isLoading,
    modalHeight,
    modalContent,
    valueDetails,
}: CommandSelectWrapperProps) {
    const t = useTranslation()
    const [showModal, setShowModal] = useState(false)

    function openModal() {
        setShowModal(true)
    }

    const handleSelect = useCallback((item: SelectMenuItem<T>) => {
        setValue(item)
        setShowModal(false)
    }, [setValue])

    return (
        <>
            <div className="flex items-center relative">
                <button
                    type="button"
                    onClick={openModal}
                    disabled={disabled}
                    className="rounded-lg focus-peer:ring-primary focus-peer:border-secondary-400 focus-peer:border focus-peer:ring-1 focus:outline-hidden disabled:cursor-not-allowed relative grow h-12 flex items-center text-left justify-bottom w-full pl-3 pr-2 py-2 bg-secondary-600 font-semibold"
                >
                    <span className='flex grow text-left items-center text-xs md:text-base'>
                        {
                            value?.imgSrc && <div className="flex items-center">
                                <div className="shrink-0 h-6 w-6 relative">
                                    <ImageWithFallback
                                        src={value.imgSrc}
                                        alt={t("Project Logo")}
                                        height="40"
                                        width="40"
                                        loading="eager"
                                        fetchPriority='high'
                                        className="rounded-md object-contain"
                                    />
                                </div>
                            </div>
                        }
                        {value ?
                            <span className="ml-3 flex font-medium flex-auto space-x-1 text-primary-buttonTextColor items-center">
                                {valueDetails || value.name}
                            </span>
                            :
                            <span className="block font-medium text-primary-text-tertiary flex-auto items-center">
                                {placeholder}
                            </span>
                        }
                    </span>
                    <span className="ml-3 right-0 flex items-center pr-2 pointer-events-none  text-primary-text">
                        {!disabled && <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                    </span>
                </button>
            </div>
            <CommandSelect
                setShow={setShowModal}
                setValue={handleSelect}
                show={showModal}
                value={value}
                searchHint={searchHint}
                valueGrouper={valueGrouper}
                values={values}
                isLoading={isLoading}
                modalHeight={modalHeight}
                modalContent={modalContent}
            />
        </>
    )
}
