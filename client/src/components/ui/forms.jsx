import { forwardRef } from 'react'
import { Search } from 'lucide-react'
import * as Switch from '@radix-ui/react-switch'
import { cn } from '../../lib/cn.js'

/**
 * Fields sit *in* the surface rather than on it — a sunken control, which is
 * how macOS distinguishes something you type into from something you press.
 * The inset shadow is dropped on focus so the accent ring is not competing
 * with a dark edge.
 */
const fieldBase =
  'w-full bg-canvas-2 border border-line rounded-[10px] text-ink text-[13px] placeholder:text-ink-3 ctl-sunken ' +
  'outline-none transition-[border-color,box-shadow] ' +
  'focus:border-accent focus:ring-4 focus:ring-[var(--accent-ring)] focus:shadow-none'

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, 'h-9 px-3', className)} {...props} />
})

export const Textarea = forwardRef(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, 'px-3 py-2 leading-relaxed resize-y min-h-[80px]', className)} {...props} />
})

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(fieldBase, 'h-9 px-3 pr-8 cursor-pointer appearance-none', className)} {...props}>
      {children}
    </select>
  )
})

/** Search box with leading icon. */
export const SearchInput = forwardRef(function SearchInput({ className, wrapClass, ...props }, ref) {
  return (
    <div data-tour="page-search" className={cn('relative flex-1 min-w-[200px]', wrapClass)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-ink-3 pointer-events-none" />
      <input
        ref={ref}
        type="text"
        className={cn(fieldBase, 'h-9 pl-9 pr-3', className)}
        autoComplete="off"
        spellCheck="false"
        {...props}
      />
    </div>
  )
})

export function Field({ label, hint, error, htmlFor, className, children }) {
  return (
    <div className={cn('mb-4', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-[12px] font-semibold text-ink-2 mb-1.5">
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1.5 text-[11.5px] text-ink-3">{hint}</p>}
      {error && <p className="mt-1.5 text-[11.5px] text-danger">{error}</p>}
    </div>
  )
}

export function Toggle({ checked, onCheckedChange, disabled, label, description }) {
  const sw = (
    <Switch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      className={cn(
        'relative h-[26px] w-[44px] shrink-0 rounded-full border border-line transition-colors',
        'data-[state=checked]:bg-accent data-[state=checked]:border-transparent data-[state=unchecked]:bg-hover',
        'disabled:opacity-40 outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]'
      )}
    >
      <Switch.Thumb className="block size-[20px] rounded-full bg-white shadow transition-transform translate-x-[2px] data-[state=checked]:translate-x-[20px]" />
    </Switch.Root>
  )
  if (!label) return sw
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-ink">{label}</div>
        {description && <div className="text-[12px] text-ink-3 mt-0.5">{description}</div>}
      </div>
      {sw}
    </label>
  )
}
