// The public mainnet key is the same fallback shipped by the Layerswap widget.
// Keep server-side discovery and the embedded widget on the same API/account.
export const transferConfig = {
    version: 'mainnet' as const,
    apiUri: process.env.NEXT_PUBLIC_TRANSFER_API_URL || 'https://api.layerswap.io',
    apiKey: process.env.NEXT_PUBLIC_TRANSFER_API_KEY || 'NDBxG+aon6WlbgIA2LfwmcbLU52qUL9qTnztTuTRPNSohf/VnxXpRaJlA5uLSQVqP8YGIiy/0mz+mMeZhLY4/Q',
}
