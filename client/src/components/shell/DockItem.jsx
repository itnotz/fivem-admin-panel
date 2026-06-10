import { motion } from 'framer-motion'
import * as RTooltip from '@radix-ui/react-tooltip'
import { cn } from '../../lib/cn.js'

/**
 * One dock icon — fixed size with a quiet hover (background + icon tint).
 * The macOS pointer-magnification was intentionally removed for a calmer,
 * classier feel; the only motion left is the shared-layout active dot.
 */
export function DockItem({ dest, active, onClick, size = 46 }) {
  const Icon = dest.icon

  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>
        <button
          onClick={onClick}
          style={{ width: size, height: size }}
          className={cn(
            'relative grid place-items-center rounded-2xl shrink-0 outline-none',
            'border transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]',
            active
              ? 'bg-accent-soft border-accent/30 text-accent'
              : 'bg-elevated/60 border-line/60 text-ink-2 hover:text-ink hover:bg-hover'
          )}
          aria-label={dest.label}
        >
          <Icon className="size-[45%]" strokeWidth={2} />
          {active && (
            <motion.span
              layoutId="dock-active-dot"
              className="absolute -bottom-[7px] size-1 rounded-full bg-accent"
            />
          )}
        </button>
      </RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side="top"
          sideOffset={12}
          className="z-[1600] glass-strong rounded-lg px-2.5 py-1 text-[12px] font-semibold text-ink shadow-lg select-none"
        >
          {dest.label}
          <RTooltip.Arrow className="fill-[var(--elevated)]" />
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}
