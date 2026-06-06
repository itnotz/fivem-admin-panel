import { cn } from '../../lib/cn.js'

export function Card({ className, children, solid = false, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-line shadow-sm',
        solid ? 'bg-surface-solid' : 'card',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, aside, className, children }) {
  return (
    <div className={cn('flex items-center gap-3 px-5 py-3.5 border-b border-line', className)}>
      <div className="min-w-0 flex-1">
        {title && <div className="text-[13px] font-semibold text-ink leading-tight truncate">{title}</div>}
        {subtitle && <div className="text-[12px] text-ink-3 mt-0.5 truncate">{subtitle}</div>}
        {children}
      </div>
      {aside && <div className="shrink-0 flex items-center gap-2">{aside}</div>}
    </div>
  )
}

export function CardBody({ className, children }) {
  return <div className={cn('p-5', className)}>{children}</div>
}
