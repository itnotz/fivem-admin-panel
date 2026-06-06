import { cn } from '../../lib/cn.js'

export function Kbd({ children, className }) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-md',
        'bg-hover border border-line text-ink-3 text-[11px] font-medium leading-none font-sans',
        className
      )}
    >
      {children}
    </kbd>
  )
}
