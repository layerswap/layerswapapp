import { HugeiconsIcon } from '@hugeicons/react'
import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import useCopyClipboard from '../../hooks/useCopyClipboard'
import React, { FC } from 'react'
import { cn } from '@/lib/utils'

interface CopyButtonProps {
  className?: string
  toCopy: string | number
  children?: React.ReactNode
  iconHeight?: number
  iconWidth?: number
  iconClassName?: string
}

const CopyButton: FC<CopyButtonProps> = ({ className, toCopy, children, iconHeight, iconWidth, iconClassName }) => {
  const [isCopied, setCopied] = useCopyClipboard()

  return (
    <div className={cn(className)} onClick={() => setCopied(toCopy)}>
      {isCopied && (
        <div className="flex items-center gap-1 cursor-pointer">
          {children}
          <HugeiconsIcon icon={Tick02Icon} className={iconClassName} width={iconWidth ? iconWidth : 16} height={iconHeight ? iconHeight : 16} />
        </div>
      )}

      {!isCopied && (
        <div className="flex items-center gap-1 cursor-pointer">
          {children}
          <HugeiconsIcon icon={Copy01Icon} className={iconClassName} width={iconWidth ? iconWidth : 16} height={iconHeight ? iconHeight : 16} />
        </div>
      )}
    </div>
  )
}

export default CopyButton