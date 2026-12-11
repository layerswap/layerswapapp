import OrganizationsPageWrapper from '@/components/pages-components/organizationsPageWrapper';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(OrganizationsPageWrapper);

export { getServerSideProps };
