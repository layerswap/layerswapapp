import React, { ComponentType } from "react";
import Layout from "@/components/layout";
import ComponentLayout from "@/components/component-layout";
import DashboardLayout from "@/components/dashboard-layout";
import { LayerswapSettings } from "@/models/LayerswapDashboardSettings";
import { DashboardConfig } from "@/types";

export interface PageLayoutProps {
    settings?: LayerswapSettings;
}

export interface PageLayoutOptions {
    hideNavbar?: boolean;
    componentLayout?: boolean;
    dashboardLayout?: boolean;
    dashboardConfigs?: () => DashboardConfig;
}

export function withPageLayout<P extends PageLayoutProps>(
    PageBody: ComponentType<P>,
    options: PageLayoutOptions = {}
) {
    const { hideNavbar = false, componentLayout = false, dashboardLayout = false, dashboardConfigs } = options;

    return function WrappedPage(props: P) {
        let content: React.JSX.Element = <PageBody {...props} />;

        if (dashboardLayout) {
            content = (
                <DashboardLayout configs={dashboardConfigs?.()}>
                    {content}
                </DashboardLayout>
            );
        }

        if (componentLayout) {
            content = <ComponentLayout>{content}</ComponentLayout>;
        }

        return (
            <Layout settings={props.settings} hideNavbar={hideNavbar}>
                {content}
            </Layout>
        );
    };
}
