import { useId } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import { cn } from '../../lib/cn.js'

/**
 * Single source of truth for panel identity.
 *
 * The panel is deliberately server-agnostic — no community logo is bundled, so
 * the same build can be dropped into any server without a rebrand. The mark is
 * drawn as vector rather than shipped as an image, so it costs no asset request
 * and stays crisp at every size.
 *
 * Renaming the panel means editing APP_NAME here and nothing else.
 *
 * The mark is a ripple: rings spreading from a dropped stone. It is monochrome
 * and inherits the ink colour rather than the accent, so it reads correctly in
 * both themes and does not shift if the accent is changed.
 */
export const APP_NAME = 'ORBIT'
export const APP_TAGLINE = 'Staff Operations Panel'

const SIZES = {
  sm: { box: 'size-8',  radius: 'rounded-[10px]', glyph: 19 },
  md: { box: 'size-12', radius: 'rounded-[14px]', glyph: 28 },
  lg: { box: 'size-20', radius: 'rounded-[22px]', glyph: 46 },
  xl: { box: 'size-24', radius: 'rounded-[26px]', glyph: 56 },
}

/**
 * Expanding rings, staggered so one is always mid-flight.
 *
 * Below `md` the animation is dropped and two static rings are drawn instead:
 * an expanding stroke at 32px is mostly invisible, and a permanently moving
 * mark in the top bar is a distraction rather than a flourish.
 */
function Ripple({ px, animate }) {
  const id = useId()
  const RINGS = [0, 1.5, 3]

  if (!animate) {
    return (
      <svg width={px} height={px} viewBox="0 0 48 48" fill="none" aria-hidden>
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="3" opacity="0.32" />
        <circle cx="24" cy="24" r="11" stroke="currentColor" strokeWidth="3" opacity="0.62" />
        <circle cx="24" cy="24" r="4.5" fill="currentColor" />
      </svg>
    )
  }

  return (
    <svg width={px} height={px} viewBox="0 0 48 48" fill="none" aria-hidden>
      <style>{`
        @keyframes bm-ripple-${id.replace(/:/g, '')} {
          0%   { transform: scale(.30); opacity: 0 }
          18%  { opacity: .85 }
          100% { transform: scale(1); opacity: 0 }
        }
      `}</style>
      {RINGS.map((delay) => (
        <circle
          key={delay}
          cx="24" cy="24" r="20"
          stroke="currentColor" strokeWidth="2"
          style={{
            transformOrigin: '24px 24px',
            animation: `bm-ripple-${id.replace(/:/g, '')} 4.5s ease-out ${delay}s infinite`,
          }}
        />
      ))}
      <circle cx="24" cy="24" r="4" fill="currentColor" />
    </svg>
  )
}

export function BrandMark({ size = 'sm', className }) {
  const s = SIZES[size] || SIZES.sm
  const reduced = usePrefersReducedMotion()
  const animate = !reduced && (size === 'lg' || size === 'xl' || size === 'md')

  return (
    <span
      aria-hidden
      className={cn('grid place-items-center shrink-0 border overflow-hidden', s.box, s.radius, className)}
      style={{
        // Neutral surface rather than the accent: the mark is monochrome, and
        // tinting the tile would put the accent back in by the side door.
        background: 'var(--elevated)',
        borderColor: 'var(--line-strong)',
        color: 'var(--ink)',
      }}
    >
      <Ripple px={s.glyph} animate={animate} />
    </span>
  )
}
