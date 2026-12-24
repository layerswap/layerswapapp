import Webhooks from '@/components/pages-components/app/webhooks';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(Webhooks, {
    componentLayout: true,
    dashboardLayout: true,
});

export { getServerSideProps };
