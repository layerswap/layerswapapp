import AuthPage from '@/components/pages-components/auth';
import { TimerProvider } from '@/context/timer';
import { getServerSideProps, AuthPageProps } from '@/lib/getAuthPageProps';
import { withPageLayout } from '@/lib/withPageLayout';

const AuthPageWithTimer = ({ swaps }: AuthPageProps) => (
    <TimerProvider>
        <AuthPage swaps={swaps} />
    </TimerProvider>
);

export default withPageLayout(AuthPageWithTimer, { hideNavbar: true });

export { getServerSideProps };
