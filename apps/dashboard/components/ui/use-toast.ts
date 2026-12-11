import { toast as sonnerToast } from "sonner"
import type { ReactNode } from "react"

type ToastInput = {
  title?: ReactNode
  description?: ReactNode
  variant?: "default" | "destructive"
  duration?: number
}

function toast(input: ToastInput) {
  const message = (input.title ?? input.description ?? "") as ReactNode
  const opts = {
    description: input.title ? input.description : undefined,
    duration: input.duration,
  }
  if (input.variant === "destructive") {
    return sonnerToast.error(message, opts)
  }
  return sonnerToast(message, opts)
}

function useToast() {
  return {
    toast,
    dismiss: (id?: string | number) => sonnerToast.dismiss(id),
  }
}

export { useToast, toast }
