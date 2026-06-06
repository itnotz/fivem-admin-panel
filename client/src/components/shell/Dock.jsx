import { useMotionValue } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import * as RTooltip from '@radix-ui/react-tooltip'
import { LayoutGrid } from 'lucide-react'
import { DockItem } from './DockItem.jsx'
import { DESTINATIONS, visibleToRole, isActivePath } from '../../lib/pageRegistry.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { useCommandPalette } from '../../providers/CommandPaletteProvider.jsx'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'

export function Dock() {
  const { roleDef } = usePermissions()
  const navigate = useNavigate()
  const location = useLocation()
  const { open: openPalette } = useCommandPalette()
  const reducedMotion = usePrefersReducedMotion()
  const mouseX = useMotionValue(Infinity)

  const items = DESTINATIONS.filter((d) => d.dock && visibleToRole(d, roleDef))

  return (
    <div className="fixed inset-x-0 bottom-0 z-[500] flex justify-center pointer-events-none pb-3">
      <RTooltip.Provider delayDuration={120} skipDelayDuration={300}>
        <div
          onMouseMove={(e) => mouseX.set(e.clientX)}
          onMouseLeave={() => mouseX.set(Infinity)}
          className="pointer-events-auto flex items-end gap-2 px-3 py-2.5 rounded-[26px] shadow-lg
                     bg-[var(--dock-bg)] border border-line/70 backdrop-blur-[28px]
                     [backdrop-filter:blur(28px)_saturate(180%)]"
          style={{ WebkitBackdropFilter: 'blur(28px) saturate(180%)' }}
        >
          {items.map((dest) => (
            <DockItem
              key={dest.key}
              dest={dest}
              active={isActivePath(dest.path, location.pathname)}
              onClick={() => navigate(dest.path)}
              mouseX={mouseX}
              reducedMotion={reducedMotion}
            />
          ))}

          <span className="self-stretch w-px bg-line/70 mx-0.5 my-1.5" />

          <DockItem
            dest={{ label: 'Search · ⌘K', icon: LayoutGrid }}
            active={false}
            onClick={() => openPalette()}
            mouseX={mouseX}
            reducedMotion={reducedMotion}
          />
        </div>
      </RTooltip.Provider>
    </div>
  )
}
