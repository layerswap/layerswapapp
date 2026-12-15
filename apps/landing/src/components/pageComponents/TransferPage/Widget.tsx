type Props = { children: React.ReactNode }

const Widget = ({ children }: Props) => {

    return <>
        <div className="mx-auto max-w-7xl px-6 lg:flex lg:px-8">
            <div className="lg:ml-96 lg:flex lg:w-full lg:justify-end lg:pl-32">
                <div className="mx-auto max-w-lg lg:mx-0 lg:w-0 lg:max-w-xl lg:flex-auto space-y-10">
                    {children}
                </div>
            </div>
        </div>
    </>
}

const Content = ({ children }: Props) => {
    return (
        <div className="mt-0 sm:mt-6 rounded-xl">
            <div className=" lg:flex lg:w-full lg:justify-end ">
                <div className="mx-auto max-w-lg lg:mx-0 lg:w-0 lg:max-w-xl lg:flex-auto space-y-14">
                    {children}
                </div>
            </div>
        </div>
    )
}

const Header = ({ children }: Props) => {
    return (
        <div className='hidden sm:block'>
            {children}
        </div>
    )
}

Widget.Content = Content
Widget.Header = Header

export { Widget }
