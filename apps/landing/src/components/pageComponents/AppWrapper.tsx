import { FC } from "react"
import { useRouter } from "next/router"
import { THEME_COLORS } from "@/models/Theme"
import { cn } from "@/lib/utils"
import ColorSchema from "./ColorSchema"
import Footer from "./Footer"
import Header from "./Header"

type Props = { children?: React.ReactNode, hideFooter?: boolean, hideHeader?: boolean }

const AppWrapper: FC<Props> = ({ children, hideFooter, hideHeader }) => {
    const router = useRouter()
    return <>
        <ColorSchema themeData={THEME_COLORS.default} />
        <div className={cn('text-primary-text', router.pathname === "/" ? 'h-screen sm:bg-linear-to-b from-secondary-900 to-secondary-500' : '', 'min-h-screen flex flex-col justify-between')}>
            {!hideHeader && <Header />}
            {children}
            {!hideFooter && <Footer />}
        </div>
    </>
}

export default AppWrapper