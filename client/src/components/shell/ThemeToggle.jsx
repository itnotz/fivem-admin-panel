import { Sun, Moon, Monitor, Check } from 'lucide-react'
import { Dropdown } from '../ui/Dropdown.jsx'
import { IconButton } from '../ui/Button.jsx'
import { Tooltip } from '../ui/Tooltip.jsx'
import { useTheme, ACCENT_OPTIONS } from '../../providers/ThemeProvider.jsx'
import { cn } from '../../lib/cn.js'

const MODES = [
  { key: 'light', label: 'Light', icon: Sun },
  { key: 'dark', label: 'Dark', icon: Moon },
  { key: 'system', label: 'System', icon: Monitor },
]

export function ThemeToggle() {
  const { theme, accent, resolvedTheme, setTheme, setAccent } = useTheme()
  const Icon = resolvedTheme === 'dark' ? Moon : Sun

  return (
    <Dropdown
      align="end"
      trigger={
        <Tooltip label="Appearance">
          <IconButton aria-label="Appearance"><Icon className="size-[18px]" /></IconButton>
        </Tooltip>
      }
    >
      <div className="px-1 pb-1.5">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-3 px-1.5 pt-1.5 pb-1">Theme</div>
        <div className="grid grid-cols-3 gap-1">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => setTheme(m.key)}
              className={cn(
                'flex flex-col items-center gap-1 py-2 rounded-lg border text-[11px] font-medium transition-colors',
                theme === m.key ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line text-ink-2 hover:bg-hover'
              )}
            >
              <m.icon className="size-4" />
              {m.label}
            </button>
          ))}
        </div>
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-3 px-1.5 pt-3 pb-1.5">Accent</div>
        <div className="flex items-center justify-between px-1">
          {ACCENT_OPTIONS.map((a) => (
            <button
              key={a.key}
              onClick={() => setAccent(a.key)}
              aria-label={a.label}
              className="size-6 rounded-full grid place-items-center transition-transform hover:scale-110"
              style={{ background: a.color }}
            >
              {accent === a.key && <Check className="size-3.5 text-white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>
    </Dropdown>
  )
}
