import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, } from "@/components/ui/input-group";
import { buttonVariants } from "@/components/ui/button";
import useCopyClipboard from "@/hooks/useCopyClipboard";
import { cn } from "@/lib/utils";

const DOCS_URL = "https://docs.layerswap.io/integration/API";

type AppOnboardingProps = {
    apiKey?: string;
    sandboxApiKey?: string;
};

type KeyFieldProps = {
    label: string;
    value?: string;
    isTestnet?: boolean;
};

const KeyField = ({ label, value, isTestnet }: KeyFieldProps) => {
    const [isCopied, setCopied] = useCopyClipboard();

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-2">
                <span
                    className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        isTestnet ? "bg-amber-500" : "bg-emerald-500"
                    )}
                    aria-hidden
                />
                <span className="text-sm font-medium">{label}</span>
            </div>
            <InputGroup>
                <InputGroupInput
                    readOnly
                    value={value || ""}
                    className="font-mono text-sm"
                    onFocus={(e) => e.currentTarget.select()}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        aria-label={`Copy ${label}`}
                        onClick={() => setCopied(value || "")}
                    >
                        <HugeiconsIcon
                            icon={isCopied ? Tick02Icon : Copy01Icon}
                            className="size-4"
                        />
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
        </div>
    );
};

const AppOnboarding = ({ apiKey, sandboxApiKey }: AppOnboardingProps) => {
    return (
        <Card className="mb-5">
            <CardContent className="space-y-6">
                <div className="space-y-1.5">
                    <h2 className="font-heading text-xl sm:text-2xl">
                        Welcome
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Send this key with every request to select its environment (mainnet / testnet)
                        — it tells the API which networks and routes to return. Both keys are always
                        available here.
                    </p>
                </div>

                <div className="space-y-4">
                    <KeyField label="Mainnet API key" value={apiKey} />
                    <KeyField label="Testnet API key" value={sandboxApiKey} isTestnet />
                </div>

                <div className="space-y-2 rounded-2xl bg-muted/40 p-4 text-sm text-muted-foreground">
                    <p>
                        Use your <span className="text-foreground">mainnet key</span> for production
                        networks, and your <span className="text-foreground">testnet key</span> to run
                        swaps on testnet networks.
                    </p>
                    <p>
                        Once swaps start coming in, your app&apos;s dashboard will show your volume,
                        counts and charts.
                    </p>
                </div>

                <div className="flex">
                    <Link
                        href={DOCS_URL}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}
                    >
                        Read the docs
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
};

export default AppOnboarding;
