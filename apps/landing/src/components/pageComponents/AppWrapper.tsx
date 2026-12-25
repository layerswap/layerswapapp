import { FC } from "react"
import { THEME_COLORS } from "@/models/Theme"
import ColorSchema from "./ColorSchema"
import Footer from "./Footer"
import Header from "./Header"

type Props = { children?: React.ReactNode, hideFooter?: boolean, hideHeader?: boolean }

const AppWrapper: FC<Props> = ({ children, hideFooter, hideHeader }) => {
    return <>
        <ColorSchema themeData={THEME_COLORS.default} />
        <div className="flex min-h-screen flex-col text-primary-text bg-secondary-700">
            {!hideHeader && <Header />}
            {children}
            {!hideFooter && <Footer />}
        </div>
    </>
}

export default AppWrapper