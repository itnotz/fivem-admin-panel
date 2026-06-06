import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import * as RTooltip from '@radix-ui/react-tooltip'
import { cn } from '../../lib/cn.js'

/**
 * One dock icon with macOS pointer-distance magnification.
 * Magnification is driven entirely by motion values (no React re-render on move).
 */
export function DockItem({ dest, active, onClick, mouseX, reducedMotion, baseSize = 46, maxSize = 68 }) {
  const ref = useRef(null)
  const Icon = dest.icon

  // distance from cursor to this item's horizontal center
  const distance = useTransform(mouseX, (x) => {
    const b = ref.current?.getBoundingClientRect() ?? { x: 0, width: baseSize }
    return x - b.x - b.width / 2
  })
  const sizeTarget = useTransform(distance, [-150, 0, 150], [baseSize, maxSize, baseSize])
  const size = useSpring(sizeTarget, { stiffness: 320, damping: 22, mass: 0.55 })
  const appliedSize = reducedMotion ? baseSize : size

  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>
        <motion.button
          ref={ref}
          onClick={onClick}
          style={{ width: appliedSize, height: appliedSize }}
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
        </motion.button>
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
