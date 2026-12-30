import { Exchange } from "@/Models/Exchange";
import type { GasWithToken } from '@layerswap/widget-types';
import type { AmountMode } from '@/lib/amountPresets';
import { NetworkRoute, Token } from "@layerswap/widget-types";

export type SwapFormValues = {
  amount?: string;
  amountMode?: AmountMode;
  /** Scope of the user's amount preset; changing the funding account or asset resets it. */
  amountPresetSource?: string;
  amountPresetError?: string;
  amountPresetPending?: boolean;
  /** Balance associated with the preset calculation, including pending/error results. */
  amountPresetBalance?: number;
  /** Fee verified by the same calculation as the preset amount. */
  amountPresetGas?: GasWithToken;
  destination_address?: string;
  //TODO: refactor
  fromAsset?: Token & { manuallySet?: boolean };
  toAsset?: Token & { manuallySet?: boolean };
  refuel?: boolean;
  /** Labels a manual transfer with the exchange it is sent from; `from` stays the network it withdraws on. */
  fromExchange?: Exchange;
  from?: NetworkRoute;
  to?: NetworkRoute;
  depositMethod?: 'wallet' | 'deposit_address',
  validatingSource?: boolean;
  validatingDestination?: boolean;
}


export type SwapDirection = "from" | "to";
