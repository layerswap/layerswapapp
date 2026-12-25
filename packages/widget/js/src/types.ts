// The widget prop/config/callback contract lives in the shared
// `@layerswap/widget-types` package so the widget and every loader share one
// source of truth. Re-exported here for local (`./types`) imports.
export type {
  WidgetProps,
  WidgetRoute,
  WidgetConfig,
  WidgetCallbacks,
  WalletDefaults,
  WalletProviderId,
  DefaultWalletProviderId,
  DepositWidgetProps,
  DepositConfig,
  DepositMethodId,
  SupportedDestination,
} from "@layerswap/widget-types";
