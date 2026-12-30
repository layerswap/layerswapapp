import { useTranslation } from "@layerswap/ui-kit/localization"
import { BookOpen, BookUser, Gift, Map, ScrollText, LibraryIcon, Shield } from "lucide-react";
import { FC } from "react";
import { useIntercom } from "react-use-intercom";
import ChatIcon from "../Icons/ChatIcon";
import GitHubLogo from "../Icons/GitHubLogo";
import SubstackLogo from "../Icons/SubstackLogo";
import TwitterLogo from "../Icons/TwitterLogo";
import YoutubeLogo from "../Icons/YoutubeLogo";
import LanguagePicker from "./LanguagePicker"
import Menu from "./Menu";
import { MenuStep } from "../../Models/Wizard";
import { WalletsMenu } from "../Wallet/WalletComponents/ConnectedWallets";

const MenuList: FC<{ goToStep: (step: MenuStep, path?: string) => void }> = ({ goToStep }) => {
    const t = useTranslation();
    const { boot, show, update } = useIntercom()

    return <div className="text-sm font-medium focus:outline-hidden h-full">
        <Menu>

            <WalletsMenu />
            <LanguagePicker />

            <Menu.Group>
                <Menu.Item onClick={() => goToStep(MenuStep.Transactions, "/transactions")} icon={<ScrollText className="h-5 w-5" />} >
                    {t("Transactions")}
                </Menu.Item>
                <Menu.Item onClick={() => goToStep(MenuStep.AddressBook)} icon={<BookUser className="h-5 w-5" />}>
                    {t("Address Book")}
                </Menu.Item>
                <Menu.Item onClick={() => goToStep(MenuStep.Campaigns, '/campaigns')} icon={<Gift className="h-5 w-5" />} >
                    {t("Campaigns")}
                </Menu.Item>
            </Menu.Group>
            <Menu.Group>
                <Menu.Item onClick={() => {
                    boot();
                    show();
                    update();
                }} target="_blank" icon={<ChatIcon strokeWidth={2} className="h-5 w-5" />} >
                    {t("Help")}
                </Menu.Item>
                <Menu.Item pathname='https://docs.layerswap.io/home' target="_blank" icon={<BookOpen className="h-5 w-5" />} >
                    {t("Docs")}
                </Menu.Item>
            </Menu.Group>

            <Menu.Group>
                <Menu.Item pathname='https://docs.layerswap.io/legal/privacy-policy' target="_blank" icon={<Shield className="h-5 w-5" />} >
                    {t("Privacy Policy")}
                </Menu.Item>
                <Menu.Item pathname='https://docs.layerswap.io/legal/terms-of-service' target="_blank" icon={<LibraryIcon className="h-5 w-5" />} >
                    {t("Terms of Service")}
                </Menu.Item>
            </Menu.Group>

            <div className="space-y-3 w-full">
                <hr className="border-secondary-500" />
                <p className="text-primary-text-tertiary flex justify-center my-3">{t("Media links & roadmap")}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 justify-center">
                {navigation.social.map((item, index) => (
                    <a key={index} target="_blank" href={item.href} className="flex relative bg-secondary-500 hover:bg-secondary-400 rounded-xl cursor-pointer select-none items-center outline-hidden text-primary-text" rel="noopener noreferrer">
                        <div className="p-2 w-full flex justify-center gap-1">
                            <item.icon className="h-5 w-5" aria-hidden="true" />
                            <p>{t(item.name)}</p>
                        </div>
                    </a>
                ))}
            </div>
        </Menu>
    </div>
}

const navigation = {
    social: [
        {
            name: 'Twitter',
            href: 'https://twitter.com/layerswap/',
            icon: (props) => TwitterLogo(props)
        },
        {
            name: 'GitHub',
            href: 'https://github.com/layerswap/layerswapapp/',
            icon: (props) => GitHubLogo(props)
        },
        {
            name: 'YouTube',
            href: 'https://www.youtube.com/@layerswaphq/',
            icon: (props) => YoutubeLogo(props)
        },
        {
            name: 'Substack',
            href: 'https://layerswap.substack.com/',
            icon: (props) => SubstackLogo(props)
        },
        {
            name: 'Roadmap',
            href: 'https://layerswap.ducalis.io/roadmap/summary/',
            icon: (props) => <Map {...props}></Map>
        }
    ]
}

export default MenuList
