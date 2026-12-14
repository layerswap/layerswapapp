import { ThemeData } from "@/models/Theme"
import { FC } from "react"
type Props = {
    theme: ThemeData
}
const ColorsSchema: FC<Props> = ({ theme }) => {

    return <>
        <style global jsx>{`
                    :root {
                        --secondary-50: ${theme.secondary[50]};
                        --secondary-100: ${theme.secondary[100]};
                        --secondary-200: ${theme.secondary[200]};
                        --secondary-300: ${theme.secondary[300]};
                        --secondary-400: ${theme.secondary[400]};
                        --secondary-500: ${theme.secondary[500]};
                        --secondary-600: ${theme.secondary[600]};
                        --secondary-700: ${theme.secondary[700]};
                        --secondary-800: ${theme.secondary[800]};
                        --secondary-900: ${theme.secondary[900]};
                        --secondary-950: ${theme.secondary[950]};
                        --primary-text: ${theme.secondary.text}
                    }
                `}
        </style>
    </>
}

export default ColorsSchema