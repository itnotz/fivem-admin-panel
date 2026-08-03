import { cn } from '../../lib/cn.js'

export function Card({ className, children, solid = false, ...props }) {
  return (
    <div
      // The material lives entirely in `.card` — no `border`/`shadow-sm`
      // utilities here. Tailwind utilities sit in a later layer than
      // @layer components, so they would silently override the glass shadow
      // and rim colour.
      className={cn('rounded-2xl', solid ? 'card card-solid' : 'card', className)}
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

/* ── Icon tile ──────────────────────────────────────────────────────
   A refined, FLAT soft chip — the brand accent by default, so icons read
   consistently across every page (no per-section rainbow). Reserve the
   semantic tones (danger / warning / success) for things that genuinely
   carry that meaning. Colors are CSS vars, so tiles track the theme and
   the runtime accent automatically. */
const TILE = {
  accent:  ['--accent-soft', '--accent'],
  success: ['--green-soft',  '--green'],
  danger:  ['--red-soft',    '--red'],
  warning: ['--amber-soft',  '--amber'],
  neutral: ['--hover',       '--ink-2'],
}
const TILE_SIZE = { sm: 'size-8', md: 'size-9', lg: 'size-11' }
const TILE_ICON = { sm: 16, md: 18, lg: 22 }

export function IconTile({ icon: Icon, tone = 'accent', size = 'md', className }) {
  const [soft, color] = TILE[tone] || TILE.accent
  return (
    <span
      className={cn('grid place-items-center shrink-0 rounded-[10px] border', TILE_SIZE[size], className)}
      style={{
        background: `var(${soft})`,
        color: `var(${color})`,
        borderColor: `color-mix(in srgb, var(${color}) 20%, transparent)`,
      }}
    >
      <Icon size={TILE_ICON[size]} strokeWidth={2} />
    </span>
  )
}
