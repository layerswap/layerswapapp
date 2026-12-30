import { useTranslation } from "../lib/localization"
import { Plus } from "lucide-react";

export function ConnectNewWalletButtonView({ onClick }: { onClick?: () => void }) {
    const t = useTranslation();
    return (
        <button type='button' onClick={onClick} className="w-full flex justify-center p-2 bg-secondary-500 rounded-md hover:bg-secondary-400">
            <div className="flex items-center text-secondary-text gap-1 px-3 py-1">
                <Plus className="h-4 w-4" />
                <span className="text-sm">
                    {t("Connect new wallet")}
                </span>
            </div>
        </button>
    )
}
