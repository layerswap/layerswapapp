import { parseAbi, type Address } from "viem"

export const BASE_CHAIN_ID = 8453
export const USDC_ADDRESS: Address = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
export const USDC_DECIMALS = 6

// ApprovedRuntimeCodeHashes for contract 42077 in monorepo's DeployableContracts.
export const VAULTATORY_RUNTIME_HASH = "0x00f2fd31b5f6091bc75c3e7e167e46adfd734b259c5c1031c24d0eb5baa62198"

// Source: layerswap/layerswap-contracts, fb39d184c83b163bf3089edce6849b752c1d569b,
// vaultatory/src/Vaultatory.sol. Include only the beneficiary interface.
export const vaultatoryAbi = parseAbi([
    "function lockedOf(address token, address beneficiary) view returns (uint256 amount)",
    "function unlockAll(address token, address to) returns (uint256 amount)",
    "event Unlocked(address indexed token, address indexed beneficiary, address indexed to, uint256 amount)",
    "error ZeroAmount()",
    "error ZeroAddress()",
    "error InsufficientLocked(uint256 requested, uint256 available)",
    "error SafeERC20FailedOperation(address token)",
])

export const decimalsAbi = parseAbi(["function decimals() view returns (uint8)"])

export function formatUsdc(amount: bigint): string {
    const cent = 10n ** BigInt(USDC_DECIMALS - 2)
    if (amount > 0n && amount < cent) return "<0.01"
    const roundedCents = (amount + cent / 2n) / cent
    return `${(roundedCents / 100n).toLocaleString("en-US")}.${(roundedCents % 100n).toString().padStart(2, "0")}`
}
