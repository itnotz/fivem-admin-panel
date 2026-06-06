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

export function CardHeader({ title, subtitle, aside, icon, tone = 'accent', className, children }) {
  return (
    <div className={cn('flex items-center gap-3 px-5 py-3.5 border-b border-line', className)}>
      {icon && <IconTile icon={icon} tone={tone} size="sm" />}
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

/* ── Glossy gradient icon tile (iOS app-icon / Settings-row motif) ──
   White glyph on a per-tone gradient with a soft colored glow. The
   single most "Apple" detail — used in stat cards, card headers,
   shortcuts and nav. Colors come from CSS vars so it tracks the theme
   and the runtime accent automatically. */
const TILE = {
  accent:  { grad: 'var(--grad-accent)',   glow: 'var(--accent)' },
  success: { grad: 'var(--grad-green)',    glow: 'var(--green)' },
  danger:  { grad: 'var(--grad-red)',      glow: 'var(--red)' },
  warning: { grad: 'var(--grad-amber)',    glow: 'var(--amber)' },
  purple:  { grad: 'var(--grad-purple)',   glow: 'var(--purple)' },
  pink:    { grad: 'var(--grad-pink)',     glow: 'var(--pink)' },
  neutral: { grad: 'var(--grad-graphite)', glow: '#52525B' },
}
const TILE_SIZE = { sm: 'size-8', md: 'size-10', lg: 'size-12' }
const TILE_ICON = { sm: 16, md: 19, lg: 23 }

export function IconTile({ icon: Icon, tone = 'accent', size = 'md', glow = true, className }) {
  const t = TILE[tone] || TILE.accent
  return (
    <span
      className={cn('icon-tile shrink-0', TILE_SIZE[size], className)}
      style={{
        background: t.grad,
        boxShadow: glow
          ? `0 6px 18px -6px color-mix(in srgb, ${t.glow} 65%, transparent), 0 2px 5px -2px rgba(0,0,0,0.4)`
          : undefined,
      }}
    >
      <Icon size={TILE_ICON[size]} strokeWidth={2.2} />
    </span>
  )
}
