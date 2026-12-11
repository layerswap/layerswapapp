import OrganizationSettingsPage from '@/components/pages-components/organization-settings';
import { organizationConfig } from '@/config/organization';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(OrganizationSettingsPage, {
    componentLayout: true,
    dashboardLayout: true,
    dashboardConfigs: organizationConfig,
});

export { getServerSideProps };
