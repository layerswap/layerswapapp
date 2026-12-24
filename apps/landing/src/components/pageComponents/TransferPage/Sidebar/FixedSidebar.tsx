import React from "react";

function Glow() {
    return (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-secondary-900 sm:bg-gradient-to-b to-secondary-500 from-secondary-900 lg:right-[calc(max(2rem,50%-38rem)+40rem)] lg:min-w-[32rem]">
            <div className="absolute inset-x-0 bottom-0 right-0 h-px bg-white mix-blend-overlay lg:left-auto lg:top-0 lg:h-auto lg:w-px" />
        </div>
    );
}

const FixedSidebar = ({ children }: { children: React.ReactNode }) => {
    const header = React.Children.toArray(children).find(
        (child: any) => child.type === FixedSidebar.Header
    );
    const content = React.Children.toArray(children).find(
        (child: any) => child.type === FixedSidebar.Content
    );
    const footer = React.Children.toArray(children).find(
        (child: any) => child.type === FixedSidebar.Footer
    );

    return (
        <div className="relative flex-none overflow-hidden lg:pointer-events-none lg:fixed lg:inset-0 lg:z-40 lg:flex lg:px-0">
            <Glow />
            <div className="relative flex flex-col lg:flex-row w-full lg:pointer-events-auto lg:mr-[calc(max(2rem,50%-38rem)+40rem)] lg:min-w-[32rem] lg:overflow-y-auto lg:overflow-x-hidden lg:pl-[max(4rem,calc(50%-45rem))] styled-scroll">
                <div className="w-full max-w-lg mx-auto lg:w-auto lg:mx-0 lg:flex lg:max-w-none lg:flex-col lg:before:flex-1 lg:before:pt-6 nested-element">
                    <div className="sm:hidden mt-10 px-6">{header}</div>
                    <div className="pb-16 pt-12 relative">{content}</div>
                    <div className="flex flex-1 items-end justify-center pb-4 lg:justify-start lg:pb-6">
                        {footer}
                    </div>
                </div>
            </div>
        </div>
    );
};

FixedSidebar.Header = function Header({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
};
FixedSidebar.Content = function Content({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
};
FixedSidebar.Footer = function Footer({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
};

export { FixedSidebar };
