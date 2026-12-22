import { tryParseUnits } from "@layerswap/utils/common";

/** The API can send zero satoshis in `amount_in_base_units` with the real amount only in the decimal `amount`. */
export function bitcoinSatoshis(amount: bigint, depositAmount: number | undefined): bigint {
    return amount === 0n ? tryParseUnits(depositAmount, 8) ?? 0n : amount
}
