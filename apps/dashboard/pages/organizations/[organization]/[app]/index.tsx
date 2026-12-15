import AppPage from '@/components/pages-components/app/app';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(AppPage, {
    componentLayout: true,
    dashboardLayout: true,
});

export { getServerSideProps };
