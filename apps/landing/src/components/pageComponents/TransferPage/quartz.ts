import styles from './Quartz.module.css'
import site from '../Site.module.css'

/** Tailark Quartz scope for page content, in the Layerswap theme. */
export const quartzTheme = styles.theme

// Layerswap's own buttons and text links in place of Tailark's.
export const primaryButton = site.button
export const secondaryButton = `${site.button} ${site.outlineButton}`
export const textLink = 'text-primary-logoColor hover:text-primary-100 font-medium'
/** "Show more" and "Show less" as in the Layerswap explorer's tables (apps/explorer/app/analytics/components/
    AssetsTable.tsx): plain text that turns white on hover, with a chevron, and 40px high for touch. */
export const moreButton = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-primary-text focus-visible:outline-none! focus-visible:ring-1 focus-visible:ring-ring'

/** Page content width: the site's 1200px container (Site.module.css .container), 40px from the edges, 20px on phones. */
export const pageContainer = 'mx-auto w-full max-w-7xl px-5 md:px-10'

/** Put on the element wrapping the embedded widget to give it the app's border. */
export const widgetFrame = styles.widgetFrame

/** The cell around each "How to bridge" card: Tailark how-it-works-1's 100px perspective and padding. */
export const illustrationCell = 'perspective-dramatic @4xl:pl-4 pl-5 pt-6'
/** The whole card, tilted in 3D as in Tailark how-it-works-1 (turned 3° about Y and skewed 4°). The fade is
    Tailark's diagonal one, from the top left and darkest at the bottom right corner, but lighter: it reaches
    nothing only at that corner (141% of the card, not 95%), with the bottom quarter also fading out, where the
    rows are cut off. It is on the card, so it tilts with it. */
export const illustrationTilt = 'rotate-y-3 -skew-y-4 mask-b-from-75% mask-radial-from-60% mask-radial-at-top-left mask-radial-[141%_141%]'
