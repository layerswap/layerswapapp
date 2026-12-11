import OrganizationsPage from '@/components/pages-components/organizations';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(OrganizationsPage, { componentLayout: true, dashboardLayout: true });

export { getServerSideProps };
