import { ShieldCheck } from 'lucide-react'
import { cn } from '../../lib/cn.js'

/**
 * Single source of truth for panel identity.
 *
 * The panel is deliberately server-agnostic — no community logo is bundled, so
 * the same build can be dropped into any server without a rebrand. The mark is
 * drawn from the accent token rather than an image, which means it tracks the
 * runtime accent and theme automatically and costs no asset request.
 *
 * Renaming the panel means editing APP_NAME here and nothing else.
 */
export const APP_NAME = 'ARGUS'
export const APP_TAGLINE = 'Staff Operations Panel'

const SIZES = {
  sm: { box: 'size-8',  radius: 'rounded-[10px]', icon: 17 },
  md: { box: 'size-12', radius: 'rounded-[14px]', icon: 25 },
  lg: { box: 'size-20', radius: 'rounded-[22px]', icon: 42 },
  xl: { box: 'size-24', radius: 'rounded-[26px]', icon: 50 },
}

export function BrandMark({ size = 'sm', className }) {
  const s = SIZES[size] || SIZES.sm
  return (
    <span
      aria-hidden
      className={cn('grid place-items-center shrink-0 border', s.box, s.radius, className)}
      style={{
        background: 'linear-gradient(140deg, var(--accent), color-mix(in srgb, var(--accent) 62%, #fff))',
        borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)',
        boxShadow: '0 4px 14px -4px color-mix(in srgb, var(--accent) 55%, transparent)',
        color: 'var(--accent-ink)',
      }}
    >
      <ShieldCheck size={s.icon} strokeWidth={2.1} />
    </span>
  )
}
