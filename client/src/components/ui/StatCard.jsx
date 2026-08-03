import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { IconTile } from './Card.jsx'
import { Sparkline } from './charts.jsx'

/**
 * A headline figure.
 *
 * Reworked to lead with the number rather than the decoration. Previously an
 * icon tile sat on top, the value came second and the label third, with a
 * gradient wash behind — so a row of these read as a row of coloured chips and
 * you had to hunt for the figures. Now: label on top, number large beneath,
 * icon small and quiet in the corner. Flat, so a grid of them reads as data.
 *
 * Tone colours the number and the icon only. It is for meaning — danger,
 * warning, success — not decoration, so most cards should leave it neutral.
 */
const TONE = {
  accent: 'text-accent', success: 'text-success',
  danger: 'text-danger', warning: 'text-warning', neutral: 'text-ink',
}

export function StatCard({ icon: Icon, value, label, sub, tone = 'neutral', onClick, trend, spark, className }) {
  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      onClick={onClick}
      data-tour="stat-cards"
      className={cn(
        'card rounded-xl p-4 text-left w-full',
        onClick && 'cursor-pointer hover:border-line-strong hover:bg-hover transition-colors',
        onClick && 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12.5px] font-medium text-ink-2 leading-snug">{label}</span>
        {/* Soft tinted chip rather than a bare grey glyph — the colour the
            original cards had, kept small so the number still leads. */}
        {Icon && <IconTile icon={Icon} tone={tone === 'neutral' ? 'accent' : tone} size="sm" />}
      </div>

      <div className="flex items-baseline gap-2 mt-2.5">
        <span className={cn('text-[28px] font-bold tracking-tight tnum leading-none', TONE[tone] || TONE.neutral)}>
          {value}
        </span>
        {trend != null && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-[11px] font-bold tnum',
              trend >= 0 ? 'text-success' : 'text-danger'
            )}
          >
            {trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>

      {sub && <div className="text-[11px] text-ink-3 mt-1.5">{sub}</div>}

      {spark && spark.length > 1 && (
        <div className="mt-2.5 -mb-1 h-6">
          <Sparkline data={spark} height={24} />
        </div>
      )}
    </Tag>
  )
}
