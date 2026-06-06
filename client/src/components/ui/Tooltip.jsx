import * as RTooltip from '@radix-ui/react-tooltip'

/** Lightweight tooltip. Wrap any trigger; pass `label`. */
export function Tooltip({ label, side = 'top', sideOffset = 8, children, delay = 200 }) {
  if (!label) return children
  return (
    <RTooltip.Provider delayDuration={delay}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content
            side={side}
            sideOffset={sideOffset}
            className="z-[1500] glass-strong rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink shadow-lg select-none data-[state=delayed-open]:animate-rise"
          >
            {label}
            <RTooltip.Arrow className="fill-[var(--elevated)]" />
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  )
}
