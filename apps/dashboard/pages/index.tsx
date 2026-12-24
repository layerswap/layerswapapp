import HomePage from '@/components/pages-components/home';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(HomePage);

export { getServerSideProps };
