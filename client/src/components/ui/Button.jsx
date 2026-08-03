import { forwardRef } from 'react'
import { cn } from '../../lib/cn.js'

/**
 * Filled and bordered variants get a raised control surface — a light hairline
 * along the top edge and a tight contact shadow. Ghost stays flat on purpose:
 * it is meant to recede until hovered.
 */
const VARIANTS = {
  primary: 'bg-accent text-accent-ink border-transparent hover:bg-accent-hover ctl-accent',
  secondary: 'bg-elevated text-ink border-line hover:bg-hover hover:border-line-strong ctl-raised',
  ghost: 'bg-transparent text-ink-2 border-transparent hover:bg-hover hover:text-ink',
  outline: 'bg-transparent text-ink border-line hover:bg-hover hover:border-line-strong',
  danger: 'bg-danger-soft text-danger border-transparent hover:bg-danger hover:text-white ctl-raised',
}
const SIZES = {
  sm: 'h-8 px-3 text-[12.5px] rounded-[9px] gap-1.5',
  md: 'h-9 px-3.5 text-[13px] rounded-[10px] gap-2',
  lg: 'h-11 px-5 text-[14px] rounded-xl gap-2',
}

export const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-semibold border whitespace-nowrap select-none',
        'transition-[background,border-color,color,transform] duration-150 active:scale-[0.97]',
        'disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        VARIANTS[variant], SIZES[size], className
      )}
      {...props}
    >
      {children}
    </button>
  )
})

export const IconButton = forwardRef(function IconButton(
  { size = 'md', variant = 'ghost', className, children, ...props },
  ref
) {
  const dim = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-11' : 'size-9'
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'inline-flex items-center justify-center rounded-[10px] border text-ink-2',
        'transition-colors duration-150 active:scale-[0.94]',
        'disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        VARIANTS[variant], dim, className
      )}
      {...props}
    >
      {children}
    </button>
  )
})
