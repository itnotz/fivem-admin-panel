import { cn } from '../../lib/cn.js'

/** Standard page title block with optional actions on the right. */
export function PageHeader({ title, subtitle, actions, className, children }) {
  return (
    <div className={cn('flex items-end justify-between gap-4 mb-5', className)}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold tracking-tight text-ink leading-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-ink-3 mt-0.5">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="shrink-0 flex items-center gap-2">{actions}</div>}
    </div>
  )
}
