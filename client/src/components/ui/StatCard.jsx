import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { IconTile } from './Card.jsx'
import { Sparkline } from './charts.jsx'

// Tone → wash colour (a faint corner glow that gives each card identity).
const WASH = {
  accent: 'var(--accent)', success: 'var(--green)',
  danger: 'var(--red)', warning: 'var(--amber)', neutral: null,
}

export function StatCard({ icon, value, label, sub, tone = 'neutral', onClick, trend, spark, className }) {
  const Tag = onClick ? 'button' : 'div'
  const wash = WASH[tone]
  return (
    <Tag
      onClick={onClick}
      data-tour="stat-cards"
      className={cn(
        'card rounded-2xl p-4 text-left w-full relative overflow-hidden group',
        'transition-[transform,box-shadow,border-color] duration-200',
        onClick && 'hover:-translate-y-0.5 hover:shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        className
      )}
    >
      {wash && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: `radial-gradient(130px 100px at 100% 0%, color-mix(in srgb, ${wash} 28%, transparent), transparent 72%)` }}
        />
      )}
      <div className="relative flex items-start justify-between mb-3">
        {icon && <IconTile icon={icon} tone={tone} size="md" />}
        {trend != null && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full pl-1 pr-1.5 py-0.5 text-[11px] font-bold tnum',
              trend >= 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
            )}
          >
            {trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="relative text-[27px] font-bold tracking-tight tnum leading-none text-ink">{value}</div>
      <div className="relative text-[12.5px] text-ink-3 mt-1.5 font-medium">{label}</div>
      {sub && <div className="relative text-[11px] text-ink-3 opacity-70 mt-0.5">{sub}</div>}
      {spark && spark.length > 1 && (
        <div className="relative mt-2.5 -mb-1 h-7">
          <Sparkline data={spark} height={28} stroke={wash || 'var(--accent)'} />
        </div>
      )}
    </Tag>
  )
}
