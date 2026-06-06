import { cn } from '../../lib/cn.js'

const TONES = {
  accent: 'text-accent bg-accent-soft',
  success: 'text-success bg-success-soft',
  danger: 'text-danger bg-danger-soft',
  warning: 'text-warning bg-warning-soft',
  purple: 'text-purple bg-purple-soft',
  neutral: 'text-ink-2 bg-hover',
}

export function StatCard({ icon: Icon, value, label, sub, tone = 'neutral', onClick, trend, className }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={cn(
        'card rounded-2xl p-4 text-left w-full relative overflow-hidden group',
        'transition-[transform,box-shadow,border-color] duration-200',
        onClick && 'hover:-translate-y-0.5 hover:shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        className
      )}
    >
      <div className="flex items-start justify-between">
        {Icon && (
          <div className={cn('grid place-items-center size-9 rounded-xl mb-3', TONES[tone])}>
            <Icon className="size-[18px]" strokeWidth={2} />
          </div>
        )}
        {trend != null && (
          <span className={cn('text-[11px] font-semibold tnum', trend >= 0 ? 'text-success' : 'text-danger')}>
            {trend >= 0 ? '+' : ''}{trend}%
          </span>
        )}
      </div>
      <div className="text-[26px] font-bold tracking-tight tnum leading-none text-ink">{value}</div>
      <div className="text-[12.5px] text-ink-3 mt-1.5 font-medium">{label}</div>
      {sub && <div className="text-[11px] text-ink-3 opacity-70 mt-0.5">{sub}</div>}
    </Tag>
  )
}
