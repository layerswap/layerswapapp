# @layerswap/widget-js

Mount a Layerswap swap or deposit form in a browser element. The loader fetches the widget from the Layerswap CDN when you mount it. The host can use plain JavaScript or any framework with access to the DOM. The widget supplies its own React runtime and styles.

## Mount a swap form

Install the loader in your app with `pnpm add @layerswap/widget-js`. Add a container to your page and run the following code from a bundled client module after the container exists.

```html
<div id="layerswap"></div>
```

```js
import { mountWidget } from '@layerswap/widget-js';

const container = document.getElementById('layerswap');
const props = { config: { version: 'testnet' } };
const widget = await mountWidget(container, props);
```

Keep the returned handle for as long as the form is visible. Pass the full next props to `update`. Call `destroy` when leaving the page or switching forms. Only one widget can be mounted per page.

```js
widget.update({ ...props, walletProvidersConfig: { include: ['evm'] } });
// In your page's teardown handler:
widget.destroy();
```

## Mount a deposit form

Use a deposit form when the host chooses the destination network, accepted tokens and recipient. Supply the actual recipient address when mounting.

```js
import { mountDepositWidget } from '@layerswap/widget-js';

export function showDeposit(container, recipientAddress) {
  return mountDepositWidget(container, {
    config: { version: 'mainnet' },
    destination: { network: 'BASE_MAINNET', tokens: ['USDC'] },
    destinationAddress: recipientAddress,
  });
}
```

Both mount functions return promises. Catch a rejected mount to show a loading error, and use `callbacks.onError` for reports from a running widget. The loader checks the signed manifest and its protocol version before loading the remote. See the [CSP requirements](../react/README.md#content-security-policy) when embedding on a site with a content security policy.

For React components with loading fallbacks and automatic cleanup, see [@layerswap/widget-react](../react/README.md).
