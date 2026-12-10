# @layerswap/wallet-imtbl-passport

Add Immutable Passport sign-in to a Layerswap widget on Immutable zkEVM. Passport announces the wallet via EIP-6963. The EVM adapter discovers it and handles the wallet connection.

## Configure Passport

Start with the [EVM adapter setup](../evm/README.md) and install `@layerswap/wallet-imtbl-passport` with `pnpm add @layerswap/wallet-imtbl-passport`. Use the client ID, publishable key and registered redirect URLs for your Immutable application.

```ts
import { createEVMProvider } from '@layerswap/wallet-evm';
import { createImmutablePassportProvider } from '@layerswap/wallet-imtbl-passport';

export const passportConfig = {
  clientId: 'YOUR_IMMUTABLE_CLIENT_ID',
  publishableKey: 'YOUR_IMMUTABLE_PUBLISHABLE_KEY',
  redirectUri: 'https://example.com/passport/callback',
  logoutRedirectUri: 'https://example.com',
};

export const walletProviders = [
  createEVMProvider(),
  createImmutablePassportProvider({ imtblPassportConfig: passportConfig }),
];
```

Pass `walletProviders` to `LayerswapProvider`. Use the publishable key for your chosen environment. The adapter uses it to select the sandbox or production Passport domain and zkEVM chain.

## Handle the redirect

On the client page served at `redirectUri`, import the same config and call the login callback once the page has loaded.

```ts
import { imtblPassportLoginCallback } from '@layerswap/wallet-imtbl-passport';
import { passportConfig } from './wallets';

await imtblPassportLoginCallback(passportConfig);
```

If the host uses [@layerswap/wallets](../../all/README.md), pass `immutablePassport: passportConfig` to `getDefaultProviders` and import the callback from `@layerswap/wallets/eager/imtbl-passport` on the redirect page.
