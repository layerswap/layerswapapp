import AppSettingsPage from '@/components/pages-components/app/app-settings';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(AppSettingsPage, {
    componentLayout: true,
    dashboardLayout: true,
});

export { getServerSideProps };
