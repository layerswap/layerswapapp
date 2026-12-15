import * as React from "react"
import { HugeiconsIcon, type HugeiconsProps, type IconSvgElement } from "@hugeicons/react"
import {
  Add01Icon,
  Alert01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  File01Icon,
  HelpCircleIcon,
  Image01Icon,
  InformationCircleIcon,
  LaptopIcon,
  Loading03Icon,
  Moon02Icon,
  MoreVerticalIcon,
  NewTwitterIcon,
  PizzaIcon,
  Refresh03Icon,
  Settings01Icon,
  Sun01Icon,
  TerminalIcon,
  Tick02Icon,
  UserIcon,
  WebhookIcon,
} from "@hugeicons/core-free-icons"

export type IconProps = Omit<HugeiconsProps, "icon">
export type Icon = (props: IconProps) => React.JSX.Element

const wrap = (icon: IconSvgElement): Icon => {
  const Component = (props: IconProps) => (
    <HugeiconsIcon icon={icon} {...props} />
  )
  return Component
}

export const Icons = {
  logo: wrap(TerminalIcon),
  app: wrap(DashboardSquare01Icon),
  close: wrap(Cancel01Icon),
  webhook: wrap(WebhookIcon),
  spinner: wrap(Loading03Icon),
  refresh: wrap(Refresh03Icon),
  chevronLeft: wrap(ArrowLeft01Icon),
  chevronRight: wrap(ArrowRight01Icon),
  trash: wrap(Delete02Icon),
  post: wrap(File01Icon),
  page: wrap(File01Icon),
  media: wrap(Image01Icon),
  settings: wrap(Settings01Icon),
  billing: wrap(CreditCardIcon),
  ellipsis: wrap(MoreVerticalIcon),
  add: wrap(Add01Icon),
  warning: wrap(Alert01Icon),
  info: wrap(InformationCircleIcon),
  user: wrap(UserIcon),
  arrowRight: wrap(ArrowRight01Icon),
  help: wrap(HelpCircleIcon),
  pizza: wrap(PizzaIcon),
  sun: wrap(Sun01Icon),
  moon: wrap(Moon02Icon),
  laptop: wrap(LaptopIcon),
  google: (props: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" {...props}>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.85 0-5.26-1.93-6.13-4.52H2.2v2.85A11 11 0 0 0 12 23Z" fill="#34A853" />
      <path d="M5.87 14.12A6.6 6.6 0 0 1 5.54 12c0-.74.13-1.45.33-2.12V7.03H2.2A11 11 0 0 0 1 12c0 1.77.42 3.45 1.2 4.97l3.67-2.85Z" fill="#FBBC05" />
      <path d="M12 5.36c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.45 2.09 14.96 1 12 1A11 11 0 0 0 2.2 7.03l3.67 2.85c.87-2.59 3.28-4.52 6.13-4.52Z" fill="#EA4335" />
    </svg>
  ),
  gitHub: (props: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 256 256" fill="currentColor" {...props}>
      <path d="M208.31,75.68A59.78,59.78,0,0,0,202.93,28,8,8,0,0,0,196,24a59.75,59.75,0,0,0-48,24H124A59.75,59.75,0,0,0,76,24a8,8,0,0,0-6.93,4,59.78,59.78,0,0,0-5.38,47.68A58.14,58.14,0,0,0,56,104v8a56.06,56.06,0,0,0,48.44,55.47A39.8,39.8,0,0,0,96,192v8H72a24,24,0,0,1-24-24A40,40,0,0,0,8,136a8,8,0,0,0,0,16,24,24,0,0,1,24,24,40,40,0,0,0,40,40H96v16a8,8,0,0,0,16,0V192a24,24,0,0,1,48,0v40a8,8,0,0,0,16,0V192a39.8,39.8,0,0,0-8.44-24.53A56.06,56.06,0,0,0,216,112v-8A58.14,58.14,0,0,0,208.31,75.68ZM200,112a40,40,0,0,1-40,40H112a40,40,0,0,1-40-40v-8a41.74,41.74,0,0,1,6.9-22.48A8,8,0,0,0,80,73.83a43.81,43.81,0,0,1,.79-33.58,43.88,43.88,0,0,1,32.32,20.06A8,8,0,0,0,119.82,64h32.35a8,8,0,0,0,6.74-3.69,43.87,43.87,0,0,1,32.32-20.06A43.81,43.81,0,0,1,192,73.83a8.09,8.09,0,0,0,1,7.65A41.72,41.72,0,0,1,200,104Z" />
    </svg>
  ),
  twitter: wrap(NewTwitterIcon),
  check: wrap(Tick02Icon),
}
