import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buttonVariants } from "@/components/ui/button";
import { AppCreateButton } from "@/components/app-create-button";
import { App, Organization } from "@/lib/layerSwapApiClient";
import { cn } from "@/lib/utils";

const DOCS_URL = "https://docs.layerswap.io/introduction";

type FirstAppCardProps = {
    organization: Organization;
    onCreated: (app: App) => void;
};

const FirstAppCard = ({ organization, onCreated }: FirstAppCardProps) => {
    const [name, setName] = useState("");

    return (
        <Card className="relative mb-5">
            <CardContent className="space-y-6">
                <div className="space-y-1.5">
                    <h2 className="font-heading text-xl sm:text-2xl">Let&apos;s create your first app</h2>
                    <p className="text-sm text-muted-foreground">
                        An app is your integration with Layerswap — it holds the API keys you&apos;ll
                        use to move crypto across chains, exchanges and wallets. Give it a name and
                        we&apos;ll set everything up for you.
                    </p>
                </div>

                <div className="space-y-2 rounded-2xl bg-muted/40 p-4 text-sm text-muted-foreground">
                    <p>
                        Once it&apos;s created you&apos;ll get a{" "}
                        <span className="text-foreground">mainnet</span> and a{" "}
                        <span className="text-foreground">testnet</span> API key. Use the testnet key to
                        try swaps on test networks, and the mainnet key for mainnet.
                    </p>
                    <p>
                        As swaps start coming in, this dashboard will show your volume, counts and
                        charts.
                    </p>
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="first-app-name" className="text-left">App name</Label>
                    <Input id="first-app-name" placeholder="Name of the app" type="text" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className="h-11 px-4" />
                </div>

                <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Link href={DOCS_URL} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>Read the docs</Link>
                    <AppCreateButton label="Create app" onSubmit={onCreated} organization={organization} appCreateParams={{ display_name: name, is_wallet: false }} />
                </div>
            </CardContent>
        </Card>
    );
};

export default FirstAppCard;
