import Layout from '@/components/pageComponents/Layout'
import Personal from '@/components/pageComponents/HomePage/Personal'
import { getServerSideProps } from '@/lib/getSettings';
import LayerSwapApiClient from '@/lib/layerswapApiClient';
import { InferGetServerSidePropsType } from 'next';
import MaintananceContent from '@/components/maintanance/maintanance';

export default function Home({ settings, themeData, apiKey }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  LayerSwapApiClient.apiKey = apiKey

  if (!settings) return <MaintananceContent />

  return (
    <Layout settings={settings}>
      <Personal />
    </Layout>
  )
}

export { getServerSideProps };