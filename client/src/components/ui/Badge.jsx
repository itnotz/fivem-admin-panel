import { cn } from '../../lib/cn.js'

const TONES = {
  neutral: 'bg-hover text-ink-2',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  purple: 'bg-purple-soft text-purple',
  pink: 'bg-pink-soft text-pink',
}

export function Badge({ tone = 'neutral', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        TONES[tone] || TONES.neutral, className
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

/** Solid color dot, for status legends. */
export function Dot({ tone = 'neutral', className }) {
  const color = {
    neutral: 'bg-ink-3', accent: 'bg-accent', success: 'bg-success',
    danger: 'bg-danger', warning: 'bg-warning', purple: 'bg-purple', pink: 'bg-pink',
  }[tone]
  return <span className={cn('inline-block size-1.5 rounded-full', color, className)} />
}
