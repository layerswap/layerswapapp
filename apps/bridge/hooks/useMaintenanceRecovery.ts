import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { startMaintenanceRecovery } from '../lib/maintenanceRecovery';

export function useMaintenanceRecovery() {
    const router = useRouter();

    useEffect(() => {
        if (!router.isReady) {
            return;
        }

        const params = new URLSearchParams();
        for (const name of ['appName', 'addressSource']) {
            const value = router.query[name];
            if (typeof value === 'string') {
                params.set(name, value);
            }
        }
        if (router.pathname === '/swap/[swapId]') {
            params.set('scope', 'networks');
        }

        const url = `${router.basePath}/api/settings-health?${params.toString()}`;
        const session = startMaintenanceRecovery(url, () => window.location.reload());
        return () => session.dispose();
    }, [router.isReady, router.asPath, router.basePath, router.pathname, router.query]);
}
