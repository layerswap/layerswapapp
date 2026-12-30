import { Html, Head, Main, NextScript } from 'next/document'
import JsonLd from '@/components/JsonLd'
import { organization } from '@/content/siteMetadata'

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <JsonLd data={organization} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
