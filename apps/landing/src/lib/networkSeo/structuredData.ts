import type { NetworkPageContent } from './content'
import type { BridgeRoute } from './routes'

const origin = 'https://layerswap.io'

export function transferStructuredData(networkSlug: string, { name, faqs }: NetworkPageContent, bridge: BridgeRoute | null) {
    const crumbs = [
        { name: 'Home', path: '/' },
        { name: 'Networks', path: '/networks' },
        { name, path: `/transfer/${networkSlug}` },
        ...(bridge ? [{ name: `${bridge.from.name} to ${name}`, path: `/transfer/${bridge.from.slug}-to-${networkSlug}` }] : []),
    ]
    return {
        '@graph': [{
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map(({ name, path }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${origin}${path}` })),
        }, {
            '@type': 'FAQPage',
            mainEntity: faqs.map(({ question, answer }) => ({
                '@type': 'Question',
                name: question,
                acceptedAnswer: { '@type': 'Answer', text: answer },
            })),
        }],
    }
}
