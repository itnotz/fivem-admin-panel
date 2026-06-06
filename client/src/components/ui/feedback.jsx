import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { Button } from './Button.jsx'

export function Spinner({ className }) {
  return <span className={cn('inline-block size-4 rounded-full border-2 border-line border-t-accent animate-spin-slow', className)} />
}

export function Loading({ label = 'Loading', className }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 py-16 text-ink-3 text-[13px]', className)}>
      <Spinner /> {label}…
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here', message, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-16 px-6', className)}>
      <Icon className="size-8 text-ink-3 opacity-50 mb-3" strokeWidth={1.6} />
      <div className="text-[14px] font-semibold text-ink">{title}</div>
      {message && <div className="text-[13px] text-ink-3 mt-1 max-w-sm">{message}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message = 'Failed to load data', onRetry, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-16 px-6', className)}>
      <AlertCircle className="size-8 text-danger opacity-80 mb-3" strokeWidth={1.6} />
      <div className="text-[14px] font-semibold text-ink">Something went wrong</div>
      <div className="text-[13px] text-ink-3 mt-1 max-w-sm">{message}</div>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      )}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('rounded-lg bg-hover animate-pulse', className)} />
}
