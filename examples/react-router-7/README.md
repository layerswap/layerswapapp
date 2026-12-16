# Layerswap widget with React Router 7

An example of serving the bundled swap and deposit forms with React Router SSR. The home route lets you switch forms inside one `LayerswapProvider`. The [app root](app/root.tsx) loads the widget stylesheet, and the [Vite config](vite.config.ts) configures wallet dependencies for the server build.

## Configure the widget

Set your WalletConnect project ID and TON configuration in the [widget component](app/components/LayerswapWidget.tsx). The demo targets mainnet. Replace the example deposit recipient with your own address before using the deposit flow.

## Getting Started

Requires Node.js 24.22.1 or later in the 24.x release line and Yarn 1.22.22.

### Installation

Install the dependencies:

```bash
yarn install --frozen-lockfile
```

### Development

Start the development server with HMR:

```bash
yarn dev
```

Your application will be available at `http://localhost:5173`.

## Building for Production

Create a production build:

```bash
yarn build
```

## Deployment

### Docker Deployment

To build and run using Docker:

```bash
docker build -t my-app .

# Run the container
docker run -p 3000:3000 my-app
```
