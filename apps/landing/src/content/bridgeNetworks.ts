export type BridgeFAQ = { question: string; answer: string; requiresDirection?: 'to' | 'from' }
export type BridgeSection = { title: string; paragraphs: string[]; requiresDirection?: 'to' | 'from' }

export type BridgeNetwork = {
    slug: string
    name: string
    appName: string
    networkId: string
    description: string
    introduction: string
    walletNote: string
    sections: BridgeSection[]
    faqs: BridgeFAQ[]
    resources: { label: string; href: string }[]
}

// Optional reviewed copy for selected networks. The API catalogue controls publication;
// adding a network here is never required to generate its page.
export const bridgeNetworks: BridgeNetwork[] = [
    {
        slug: 'starknet',
        name: 'Starknet',
        appName: 'Starknet',
        networkId: 'STARKNET_MAINNET',
        description: 'Bridge to and from Starknet with Layerswap. Learn how to fund your Starknet wallet, choose your token, and check fees before starting a transfer.',
        introduction: 'Move assets to or from Starknet with Layerswap. Choose a supported source network or exchange, select the token you want to receive, and send funds to your Starknet wallet.',
        walletNote: 'Use a Starknet-compatible wallet and its Starknet receiving address.',
        sections: [
            {
                title: 'Bridge from Ethereum to Starknet',
                requiresDirection: 'to',
                paragraphs: [
                    'To move funds from Ethereum to Starknet, open Layerswap with Starknet selected as the destination. Choose Ethereum as the source, then select your source token, destination token, and amount. The app shows which combinations are currently available.',
                    'Enter your Starknet receiving address and review the amount you will receive before following the deposit instructions. You can also choose another supported source network or exchange in the same flow.',
                ],
            },
            {
                title: 'Choose the right token for your Starknet wallet',
                paragraphs: [
                    'Check the exact token name on the receiving side. In particular, USDC and USDC.e on Starknet are different tokens. Select the version accepted by the wallet or application you plan to use.',
                    'Moving funds between networks and converting tokens within Starknet are different tasks. If your funds are already on Starknet and you want to convert USDC.e to USDC, use the linked USDC migration guide.',
                ],
            },
            {
                title: 'Layerswap and the native Starknet bridge',
                paragraphs: [
                    'StarkGate is the native bridge between Ethereum and Starknet. Layerswap provides another way to move assets, with supported network and exchange routes available in the app. Starknet lists Layerswap in its bridges directory.',
                    'Compare the route, token received, fees, and estimated transfer time for your particular amount before choosing a bridge.',
                ],
            },
        ],
        faqs: [
            {
                question: 'How do I bridge to Starknet with Layerswap?',
                requiresDirection: 'to',
                answer: 'Open Layerswap with Starknet as the destination. Select your source network or exchange, token, and amount. Enter your Starknet address, review the quote, and follow the deposit instructions in the app.',
            },
            {
                question: 'Can I bridge from Starknet to another network?',
                requiresDirection: 'from',
                answer: 'Yes. Select Starknet as the source and choose a supported destination in Layerswap. The available tokens and routes can differ from transfers into Starknet, so check the quote for your direction.',
            },
            {
                question: 'Do I need a Starknet wallet?',
                answer: 'You need a receiving address on Starknet when bridging into the network. Use a Starknet-compatible wallet; do not assume the Ethereum address in your EVM wallet is your Starknet address.',
            },
            {
                question: 'What does a Starknet bridge transfer cost?',
                answer: 'The quote depends on your source, destination, token, and amount. Check the fees and amount received in Layerswap before proceeding, along with any network or exchange withdrawal fee shown by the service you send from.',
            },
            {
                question: 'How long does bridging to Starknet take?',
                requiresDirection: 'to',
                answer: 'Use the estimate shown for your route in the app. Completion depends on the source deposit, network confirmations, and route availability; exchange withdrawals can add processing time.',
            },
        ],
        resources: [
            { label: 'Starknet bridges directory', href: 'https://www.starknet.io/bridges-and-onramps/' },
            { label: 'Swap USDC.e to USDC on Starknet', href: '/transfer/starknet_usdc' },
            { label: 'Migrate old DAI on Starknet', href: '/transfer/dai' },
        ],
    },
    {
        slug: 'fuel',
        name: 'Fuel',
        appName: 'Fuel Ignition',
        networkId: 'FUEL_MAINNET',
        description: 'Bridge to and from Fuel Ignition with Layerswap. Learn how to fund your Fuel wallet, select a route, and review transfer fees and the amount received.',
        introduction: 'Bring assets to Fuel Ignition or move them to another supported network with Layerswap. Start with Fuel selected, then choose your token, amount, and receiving wallet.',
        walletNote: 'Choose Fuel Ignition mainnet and a receiving address from a Fuel-compatible wallet.',
        sections: [
            {
                title: 'Bridge from Ethereum to Fuel Ignition',
                requiresDirection: 'to',
                paragraphs: [
                    'Open Layerswap with Fuel Ignition as the destination and choose Ethereum as the source. Select an available token and enter the amount to see the quote. Other supported source networks are available in the same selector.',
                    'Use the receiving address from your Fuel wallet. Review the destination token and amount, then follow the instructions to send your deposit on the selected source network.',
                ],
            },
            {
                title: 'Prepare your Fuel wallet',
                paragraphs: [
                    'Fuel Ignition is the mainnet network name shown in Layerswap. Set up a Fuel-compatible wallet before transferring; Fuel’s getting-started guide includes Fuel Wallet, Fuelet, and Bako Safe.',
                    'Fuel uses ETH for transaction fees. If you plan to use an application after receiving another token, check that your Fuel wallet also has enough ETH for the transactions you intend to make.',
                ],
            },
            {
                title: 'Layerswap and the native Fuel bridge',
                paragraphs: [
                    'Fuel’s native bridge connects Ethereum and Fuel Ignition. Layerswap offers transfers across its supported networks, and Fuel links to Layerswap from its bridge and getting-started guide.',
                    'The native bridge and Layerswap have different transfer processes. Check the available transfer directions, tokens, quote, and estimate in Layerswap before sending funds.',
                ],
            },
        ],
        faqs: [
            {
                question: 'How do I bridge to Fuel with Layerswap?',
                requiresDirection: 'to',
                answer: 'Choose Fuel Ignition as the destination in Layerswap. Select the source network, token, and amount, then enter your Fuel receiving address. Review the quote and follow the deposit instructions to complete the transfer.',
            },
            {
                question: 'Is Fuel Ignition the same network as Fuel mainnet?',
                answer: 'Fuel Ignition is the mainnet name used in Layerswap. Select Fuel Ignition for real asset transfers and use a mainnet receiving address from your Fuel wallet.',
            },
            {
                question: 'Can I bridge from Fuel back to Ethereum?',
                requiresDirection: 'from',
                answer: 'Select Fuel Ignition as the source and Ethereum as the destination in Layerswap to check available tokens and the current quote. You can also select another supported destination network.',
            },
            {
                question: 'What token pays for transaction fees on Fuel?',
                answer: 'Fuel uses ETH for transaction fees. Receiving another asset does not necessarily give you ETH, so check your Fuel wallet balance before using applications or sending a transaction.',
            },
            {
                question: 'What are the fees and transfer time for bridging to Fuel?',
                requiresDirection: 'to',
                answer: 'Fees and transfer estimates depend on the route, token, and amount. Review the quote in Layerswap and any source-network transaction fee before starting. Availability and completion times can change with network conditions.',
            },
        ],
        resources: [
            { label: 'Fuel getting-started guide', href: 'https://docs.fuel.network/guides/user-quickstart/' },
            { label: 'Native Fuel bridge', href: 'https://app.fuel.network/bridge' },
        ],
    },
]

export const bridgeNetworkLinks = bridgeNetworks.map(({ slug, name }) => ({
    href: `/transfer/${slug}`,
    label: `${name} bridge`,
}))
