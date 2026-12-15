import { Icons } from "@/components/icons"
import { cn } from "@/lib/utils"
import { Button, type ButtonProps } from "./button"

export function RefreshButton({ refreshing, ...props }: ButtonProps & { refreshing: boolean }) {
  return (
    <Button type="button" variant="outline" size="sm" {...props} aria-busy={refreshing} disabled={refreshing || props.disabled} className={cn("active:not-aria-[haspopup]:translate-y-0", props.className)}>
      {refreshing ? <Icons.spinner className="size-4 animate-spin" aria-hidden="true" /> : <Icons.refresh className="size-4" aria-hidden="true" />} Refresh
    </Button>
  )
}
