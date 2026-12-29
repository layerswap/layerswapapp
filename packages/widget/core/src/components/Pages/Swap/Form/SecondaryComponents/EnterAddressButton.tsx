import { FC } from "react";
import SubmitButton from "@/components/Buttons/submitButton";
import Address from "@/components/Input/Address";
import { Partner } from "@/Models/Partner";

type Props = {
    partner: Partner | undefined;
    isDisabled?: boolean;
}

/** Submit-sized button that opens the recipient picker. */
const EnterAddressButton: FC<Props> = ({ partner, isDisabled }) => (
    <Address partner={partner} triggerAsChild>
        {() => (
            <SubmitButton type="button" className="w-full" isDisabled={isDisabled}>
                <span className="grow text-center">Enter destination address</span>
            </SubmitButton>
        )}
    </Address>
);

export default EnterAddressButton;
