import useWindowDimensions from "@/hooks/useWindowDimensions"

export const Header = ({ header }: { header: React.ReactNode }) => {
    const { isMobile } = useWindowDimensions()

    if (!isMobile) return null

    return (
        <div className="sm:hidden mt-10 px-6">
            {header}
        </div>
    )
}