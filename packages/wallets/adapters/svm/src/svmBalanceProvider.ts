import { NetworkType } from '@layerswap/widget-types';
import { fetchWithTimeout } from "@layerswap/utils";
import { BalanceProvider, insertIfNotExists } from "@layerswap/widget-types";

export class SolanaBalanceProvider extends BalanceProvider {
    supportsNetwork: BalanceProvider['supportsNetwork'] = (network) => {
        return network.type === NetworkType.Solana
    }

    fetchBalance: BalanceProvider['fetchBalance'] = async (address, network, _options) => {
        if (!address) return

        const tokens = insertIfNotExists(network.tokens || [], network.token)
        const [{ PublicKey, Connection }, { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID }] = await Promise.all([
            import("@solana/web3.js"),
            import("@solana/spl-token"),
        ]);
        class SolanaConnection extends Connection { }
        const walletPublicKey = new PublicKey(address)

        const connection = new SolanaConnection(
            `${network.node_url}`,
            {
                commitment: "confirmed",
                fetch(input, init) {
                    return fetchWithTimeout(input, { ...init, timeoutMs: _options?.timeoutMs ?? 60000 })
                },
            }
        );

        const [nativeBalance, legacyAccounts, token2022Accounts] = await Promise.all([
            connection.getBalance(walletPublicKey),
            connection.getParsedTokenAccountsByOwner(walletPublicKey, {
                programId: TOKEN_PROGRAM_ID,
            }),
            connection.getParsedTokenAccountsByOwner(walletPublicKey, {
                programId: TOKEN_2022_PROGRAM_ID,
            }),
        ]);

        const balancesByMint = new Map<string, bigint>();
        for (const { account } of [...legacyAccounts.value, ...token2022Accounts.value]) {
            const { mint, tokenAmount } = account.data.parsed.info;
            balancesByMint.set(mint, (balancesByMint.get(mint) ?? 0n) + BigInt(tokenAmount.amount));
        }

        return tokens.map(token => {
            try {
                return {
                    network: network.name,
                    token: token.symbol,
                    amount: token.contract
                        ? balancesByMint.get(new PublicKey(token.contract).toBase58()) ?? 0n
                        : BigInt(nativeBalance),
                    request_time: new Date().toJSON(),
                    decimals: Number(token?.decimals),
                    isNativeCurrency: !token.contract,
                };
            }
            catch (error) {
                return this.resolveTokenBalanceFetchError(
                    error instanceof Error ? error : new Error(String(error)),
                    token,
                    network,
                    !token.contract,
                );
            }
        })
    }
}
