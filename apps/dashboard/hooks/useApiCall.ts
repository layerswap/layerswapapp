import { useState } from "react";
import { toast } from "@/components/ui/use-toast";
import { EmptyApiResponse } from "@/models/ApiResponse";

type ToastConfig = { title: string; description?: string };

interface UseApiCallOptions<TArgs extends unknown[], TResult> {
    onSuccess?: (result: TResult, ...args: TArgs) => unknown;
    onError?: (error: unknown) => void;
    successToast?: ToastConfig;
    errorToast?: Partial<ToastConfig>;
}

interface ApiErrorShape {
    response?: { data?: { error?: { message?: string; code?: string } } };
}

export function useApiCall<TArgs extends unknown[], TResult extends EmptyApiResponse>(
    fn: (...args: TArgs) => Promise<TResult>,
    options: UseApiCallOptions<TArgs, TResult> = {}
) {
    const [loading, setLoading] = useState(false);

    const showErrorToast = (apiMessage?: string) => {
        toast({
            title: options.errorToast?.title ?? "Something went wrong.",
            description:
                apiMessage ??
                options.errorToast?.description ??
                "Your request failed. Please try again.",
            variant: "destructive",
        });
    };

    const execute = async (...args: TArgs): Promise<TResult | undefined> => {
        setLoading(true);
        try {
            const result = await fn(...args);
            if (result?.error) {
                showErrorToast(result.error.message);
                return undefined;
            }
            await options.onSuccess?.(result, ...args);
            if (options.successToast) toast(options.successToast);
            return result;
        } catch (e) {
            const apiError = e as ApiErrorShape;
            showErrorToast(apiError?.response?.data?.error?.message);
            options.onError?.(e);
            return undefined;
        } finally {
            setLoading(false);
        }
    };

    return { execute, loading };
}
