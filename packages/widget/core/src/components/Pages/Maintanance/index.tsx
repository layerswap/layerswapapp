import { useTranslation } from "@layerswap/ui-kit/localization"
import { useEffect } from "react";
import { useIntercom } from "react-use-intercom";
import SubmitButton from "@/components/Buttons/submitButton";
import LayerSwapLogo from "@/components/Icons/layerSwapLogo";
import TwitterLogo from "@/components/Icons/TwitterLogo";
import ThemeWrapper from "@/components/themeWrapper";

function MaintananceContent(props) {
    const t = useTranslation();
    const { boot, update } = useIntercom()

    useEffect(() => {
        boot()
        update()
    })

    const twitterLogo = <TwitterLogo className="text-primary-text h-6 w-6" />
    return (
        <ThemeWrapper>
            <div className="flex items-stretch flex-col">
                <LayerSwapLogo className="h-8 mt-4 md:hidden w-auto text-primary-logoColor fill-primary-text" />
                <div {...props}>
                    <div className="bg-secondary-700 shadow-card rounded-lg w-full mt-10 overflow-hidden relative">
                        <div className="relative overflow-hidden h-1 flex rounded-t-lg bg-secondary-500"></div>
                        <div className="p-2">
                            <div className="flex flex-col justify-center space-y-12 p-10 text-primary-text md:min-h-fit min-h-[400px]">
                                <h1 className="text-xl tracking-tight text-gray-200">
                                    <p className="mb-4 text-secondary-text">
                                        {t("We're upgrading our systems and infrastructure to give you the best experience yet.")}
                                    </p>
                                    <span className="block font-bold text-2xl xl:inline"><span>{t("We'll be back at")}</span> <span>{new Date(1748448000000).toLocaleTimeString()}</span></span>
                                </h1>
                                <SubmitButton onClick={() => window.open('https://twitter.com/layerswap', '_blank')} icon={twitterLogo} isDisabled={false} isSubmitting={false}>{t("Follow for updates")}</SubmitButton>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </ThemeWrapper>
    );
}

export default MaintananceContent;
