export class Exchange {
    display_name: string;
    name: string;
    logo: string;
    metadata: {
        o_auth: {
            connect_url: string,
            authorize_url: string
        } | null
    }
}
