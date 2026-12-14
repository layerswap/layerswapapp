type Props = {
    failed: boolean
    onRetry: () => void
}

export default function WidgetLoadingState({ failed, onRetry }: Props) {
    return (
        <div className="mx-auto flex min-h-[440px] w-full max-w-lg flex-col items-center justify-center gap-4 rounded-3xl bg-secondary-600 p-6 text-center text-sm text-secondary-text" role={failed ? 'alert' : 'status'}>
            <p>{failed ? 'Unable to load the widget. Please try again.' : 'Loading widget…'}</p>
            {failed && (
                <button type="button" onClick={onRetry} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                    Try again
                </button>
            )}
        </div>
    )
}
