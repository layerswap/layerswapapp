import { Search, X } from 'lucide-react'

export default function AppSearch({ value, onChange, label, controls, className = '' }: {
    value: string; onChange: (value: string) => void; label: string; controls: string; className?: string
}) {
    return <label className={`relative flex h-10 cursor-text items-center rounded-lg bg-secondary-500 px-2 focus-within:bg-secondary-300 ${className}`}>
        <Search className="ml-1 mr-3 size-4 shrink-0 text-secondary-text" aria-hidden="true" />
        <input type="search" value={value} onChange={event => onChange(event.target.value)}
            onKeyDown={event => { if (event.key === 'Escape') onChange('') }}
            placeholder={label} aria-label={label} aria-controls={controls} autoComplete="off" spellCheck={false}
            className="block w-full min-w-0 appearance-none border-0 bg-transparent px-0 py-2 text-base text-primary-text outline-none placeholder:text-primary-text-placeholder focus:ring-0 [&::-webkit-search-cancel-button]:appearance-none" />
        {value ? <button type="button" aria-label="Clear search" onMouseDown={event => event.preventDefault()} onClick={() => onChange('')}
            className="ml-2 flex size-4 shrink-0 cursor-pointer items-center justify-center text-primary-text-placeholder">
            <X className="size-4" aria-hidden="true" />
        </button> : null}
    </label>
}
