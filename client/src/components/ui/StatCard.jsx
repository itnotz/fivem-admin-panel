import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { IconTile } from './Card.jsx'
import { Sparkline } from './charts.jsx'

// Tone → the hue the glass takes. Neutral cards stay untinted; reserve the
// semantic tones for numbers that genuinely carry that meaning.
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
      // `--tint` drives both the wash and the rim colour from .card-tinted.
      style={wash ? { '--tint': wash } : undefined}
      className={cn(
        'card rounded-2xl p-5 text-left w-full relative overflow-hidden group',
        wash && 'card-tinted',
        'transition-[transform,box-shadow,border-color] duration-200',
        onClick && 'hover:-translate-y-0.5 hover:shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        className
      )}
    >
      {/* Label leads, icon sits opposite it. The value is what you came for, but
          the label is what tells you which value you are looking at — burying it
          underneath meant reading the number twice. */}
      <div className="relative flex items-center justify-between gap-2 mb-3">
        <span className="t-label truncate">{label}</span>
        {icon && <IconTile icon={icon} tone={tone} size="sm" className="shrink-0" />}
      </div>

      <div className="relative t-value">{value}</div>

      {/* One quiet line beneath: the trend and the context that explains it. */}
      {(trend != null || sub) && (
        <div className="relative flex items-center gap-2 mt-2">
          {trend != null && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full pl-1 pr-1.5 py-0.5 text-[11px] font-semibold tnum shrink-0',
                trend >= 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
              )}
            >
              {trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {Math.abs(trend)}%
            </span>
          )}
          {sub && <span className="t-caption truncate">{sub}</span>}
        </div>
      )}

      {spark && spark.length > 1 && (
        <div className="relative mt-3 -mb-1 h-7">
          <Sparkline data={spark} height={28} stroke={wash || 'var(--accent)'} />
        </div>
      )}
    </Tag>
  )
}
