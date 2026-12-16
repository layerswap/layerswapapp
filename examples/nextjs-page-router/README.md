# Layerswap Widget + Next.js Example

This example demonstrates how to integrate the [Layerswap Widget](https://github.com/layerswap/layerswapapp) in a [Next.js](https://nextjs.org/) Page Router.

## Getting started

### Prerequisites

- Node.js 24.22.1 or later in the 24.x release line
- Yarn 1.22.22 or later

### Installation

Install dependencies:

```bash
yarn install
```

### Environment Setup

Create a `.env.local` file in the root directory and add your API keys:

```env
NEXT_PUBLIC_API_KEY=YOUR_API_KEY
```

The widget uses the production API at `https://api.layerswap.io`. Set
`NEXT_PUBLIC_API_KEY` to your mainnet app key from the Partner Dashboard.
[API keys and environments](https://docs.layerswap.io/get-started/api-keys)

### Running the Development Server

```bash
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the widget.
