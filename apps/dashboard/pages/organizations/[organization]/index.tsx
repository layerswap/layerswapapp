import AppsPage from '@/components/pages-components/apps';
import { organizationConfig } from '@/config/organization';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(AppsPage, {
    componentLayout: true,
    dashboardLayout: true,
    dashboardConfigs: organizationConfig,
});

export { getServerSideProps };
