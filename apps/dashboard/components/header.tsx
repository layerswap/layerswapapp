import { Skeleton } from "./ui/skeleton"

interface DashboardHeaderProps {
  heading: React.ReactNode
  text?: string
  children?: React.ReactNode
}

export function DashboardHeader({
  heading,
  text,
  children,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="grid min-w-0 gap-1">
        <div className="truncate text-xl font-medium tracking-tight sm:text-2xl">{heading}</div>
        {text && <p className="text-base text-muted-foreground sm:text-lg">{text}</p>}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  )
}

DashboardHeader.Skeleton = function DashboardHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="grid min-w-0 gap-1">
        <Skeleton className="h-7 w-24 sm:h-8" />
        <Skeleton className="h-6 w-48 sm:h-7" />
      </div>
      <Skeleton className="h-9 w-28 shrink-0 rounded-xl" />
    </div>
  )
}
