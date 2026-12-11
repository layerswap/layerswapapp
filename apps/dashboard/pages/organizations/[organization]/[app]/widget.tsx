import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import { getServerSideProps } from '@/lib/getSettings';
import { withPageLayout } from '@/lib/withPageLayout';

const Integration = () => {
    const [iframeLoaded, setIframeLoaded] = useState(false);

    return (
        <>
            {!iframeLoaded && (
                <div className="mx-auto flex w-full flex-col justify-center items-center space-y-6 h-full mt-4">
                    <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                </div>
            )}
            <iframe
                style={{ visibility: iframeLoaded ? 'visible' : 'hidden', height: iframeLoaded ? '' : '0vh' }}
                onLoad={() => setIframeLoaded(true)}
                className="h-full pb-5 xl:h-[105vh] 2xl:h-full"
                src="https://layerswap-landing-git-dev-layerswap.vercel.app/integration?theme=dashboard"
            />
        </>
    );
};

export default withPageLayout(Integration, {
    componentLayout: true,
    dashboardLayout: true,
});

export { getServerSideProps };
