import { cn } from '../../lib/cn.js'

/**
 * Controlled tab bar.
 * @param {{key:string,label:string,count?:number,icon?:any}[]} tabs
 * @param value / onChange
 * @param variant 'underline' | 'segment'
 */
export function Tabs({ tabs, value, onChange, variant = 'underline', className }) {
  if (variant === 'segment') {
    // macOS segmented control: a sunken track with one raised segment riding
    // in it, rather than a row of buttons that happen to be boxed.
    return (
      <div className={cn('inline-flex items-center gap-1 p-1 rounded-xl bg-canvas-2 border border-line ctl-sunken', className)}>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              'inline-flex items-center gap-1.5 h-7 px-3 rounded-lg text-[12.5px] font-medium',
              'transition-[background,color,box-shadow] duration-150',
              value === t.key
                ? 'bg-elevated text-ink ctl-raised'
                : 'text-ink-3 hover:text-ink-2'
            )}
          >
            {t.icon && <t.icon className="size-3.5" />}
            {t.label}
            {t.count != null && <span className="text-ink-3 tnum">{t.count}</span>}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className={cn('flex items-center gap-0.5 border-b border-line overflow-x-auto', className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'relative inline-flex items-center gap-2 px-3.5 h-10 text-[13px] font-medium whitespace-nowrap transition-colors',
            value === t.key ? 'text-ink' : 'text-ink-3 hover:text-ink-2'
          )}
        >
          {t.icon && <t.icon className="size-4" />}
          {t.label}
          {t.count != null && (
            <span className={cn('inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tnum',
              value === t.key ? 'bg-accent-soft text-accent' : 'bg-hover text-ink-3')}>
              {t.count}
            </span>
          )}
          {value === t.key && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  )
}

/** Pill-style filter chips with optional counts + color dots. */
export function FilterChips({ chips, value, onChange, className }) {
  return (
    <div className={cn('flex items-center gap-1.5 flex-wrap', className)}>
      {chips.map((c) => (
        <button
          key={c.key}
          onClick={() => onChange(c.key)}
          className={cn(
            'inline-flex items-center gap-1.5 h-7 px-3 rounded-full border text-[12px] font-medium transition-colors whitespace-nowrap',
            value === c.key
              ? 'bg-accent-soft border-accent/30 text-accent'
              : 'bg-transparent border-line text-ink-3 hover:bg-hover hover:text-ink-2'
          )}
        >
          {c.dot && <span className={cn('size-1.5 rounded-full', c.dot)} />}
          {c.icon && <c.icon className="size-3.5" />}
          {c.label}
          {c.count != null && <span className="tnum opacity-80 font-semibold">{c.count}</span>}
        </button>
      ))}
    </div>
  )
}
