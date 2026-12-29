import { WidgetHeaderView } from "@layerswap/ui-kit/internal"
import { useInitialSettings } from "@/context/settings"
import { WidgetBackButton } from "./Widget/WidgetNavigationView"
import LogoWithDetails from "./Common/LogoWithDetails"
import { WalletsHeader } from "./Wallet/WalletComponents/ConnectedWallets"
import LayerswapMenu from "./Menu"
import AppSettings from "@/lib/AppSettings"
import LayerSwapApiClient from "@/lib/apiClients/layerSwapApiClient"

type Props = {
   goBack: (() => void) | undefined | null
}

function HeaderWithMenu({ goBack }: Props) {
   const { hideLogo } = useInitialSettings()
   const { header, enableWideVersion } = AppSettings.ThemeData ?? {}
   const isPartner = LayerSwapApiClient.apiKey !== AppSettings.LayerswapApiKeys.mainnet &&
      LayerSwapApiClient.apiKey !== AppSettings.LayerswapApiKeys.testnet

   let start: React.ReactNode = null
   if (goBack) {
      start = <WidgetBackButton onClick={goBack} />
   } else if (!header?.hideTabs && enableWideVersion && isPartner && !hideLogo) {
      start = <LogoWithDetails className="md:hidden" />
   }

   return (
      <WidgetHeaderView
         start={start && <div className="w-fit">{start}</div>}
         end={<>
            {header?.hideWallets ? null : <WalletsHeader />}
            {header?.hideMenu ? null : <LayerswapMenu />}
         </>}
      />
   )
}

export default HeaderWithMenu
