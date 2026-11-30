import { FC } from "react";
import { themeCssVariables } from "@layerswap/ui-kit/internal";
import type { ThemeData } from "../Models/Theme";

type Props = {
    themeData?: ThemeData | null
}

const ColorSchema: FC<Props> = ({ themeData }) => (
    <style>{`:root {${themeCssVariables(themeData)}}`}</style>
)
export default ColorSchema
