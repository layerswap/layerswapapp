import { FC } from "react";

type TranfserHeaderProps = {
    title: React.ReactNode;
}

const TransferHeader: FC<TranfserHeaderProps> = ({ title }) => {
    return (
        <div className="mx-auto max-w-6xl space-y-3 sm:space-y-10">
            <h1 className="mx-auto max-w-2xl mt-2 text-3xl font-bold tracking-tight sm:tracking-normal text-white sm:text-5xl">
                {title}
            </h1>
        </div>
    )
}

export default TransferHeader
