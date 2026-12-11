import { BaseApp, Organization } from "@/lib/layerSwapApiClient";

export interface LayerswapDashboardSettings extends LayerswapSettings {
    app?: BaseApp;
    organization?: Organization
}

export interface LayerswapSettings {
    organizations: OrganizationWithApps[]
};

export interface OrganizationWithApps extends Organization {
    apps?: BaseApp[]
}