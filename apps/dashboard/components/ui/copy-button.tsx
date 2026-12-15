import { HugeiconsIcon } from '@hugeicons/react'
import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import useCopyClipboard from '../../hooks/useCopyClipboard'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface CopyButtonProps extends ComponentProps<'button'> {
  toCopy: string | number
  iconHeight?: number
  iconWidth?: number
  iconClassName?: string
}

export default function CopyButton({ className, toCopy, children, iconHeight = 16, iconWidth = 16, iconClassName, 'aria-label': ariaLabel = 'Copy', onClick, ...props }: CopyButtonProps) {
  const [isCopied, setCopied] = useCopyClipboard()

  return (
    <button {...props} type="button" className={cn("inline-flex items-center gap-1 cursor-pointer", className)} aria-label={isCopied ? 'Copied' : ariaLabel} onClick={event => { onClick?.(event); if (!event.defaultPrevented) setCopied(toCopy) }}>
      {children}
      <HugeiconsIcon icon={isCopied ? Tick02Icon : Copy01Icon} className={iconClassName} width={iconWidth} height={iconHeight} aria-hidden="true" />
    </button>
  )
}
