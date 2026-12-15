import Head from 'next/head'
import { InferGetServerSidePropsType } from 'next'
import Layout from '@/components/pageComponents/Layout'
import DepositLanding from '@/components/pageComponents/DepositPage/DepositLanding'
import { getServerSideProps } from '@/lib/getSettings'
import LayerSwapApiClient from '@/lib/layerswapApiClient'
import MaintananceContent from '@/components/maintanance/maintanance'

export default function DepositDemo({ settings, apiKey }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  LayerSwapApiClient.apiKey = apiKey as string

  if (!settings) return <MaintananceContent />

  return (
    <Layout settings={settings as any}>
      <Head>
        <title>Layerswap Deposit Widget — Accept deposits from any chain</title>
        <meta
          name="description"
          content="Embed the Layerswap Deposit Widget and let users fund your app from any chain or exchange in a few lines of code."
        />
      </Head>
      <DepositLanding />
    </Layout>
  )
}

export { getServerSideProps }
