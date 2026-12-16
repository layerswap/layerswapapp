import { FC } from "react"
import { THEME_COLORS } from "@/models/Theme"
import ColorSchema from "./ColorSchema"
import Footer from "./Footer"
import Header from "./Header"
import styles from "./Site.module.css"

type Props = { children?: React.ReactNode, hideFooter?: boolean, hideHeader?: boolean }

const AppWrapper: FC<Props> = ({ children, hideFooter, hideHeader }) => {
    return <>
        <ColorSchema themeData={THEME_COLORS.default} />
        <div className={`${styles.theme} ${styles.shell}`}>
            {!hideHeader && <Header />}
            {children}
            {!hideFooter && <Footer />}
        </div>
    </>
}

export default AppWrapper