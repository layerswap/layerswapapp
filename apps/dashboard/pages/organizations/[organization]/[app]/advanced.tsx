import AdvancedPage from '@/components/pages-components/app/advanced';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

export default withPageLayout(AdvancedPage, {
    componentLayout: true,
    dashboardLayout: true,
});

export { getServerSideProps };
