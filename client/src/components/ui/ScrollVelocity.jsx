// ScrollVelocity — seamless marquee whose speed reacts to scroll velocity.
// On non-scrolling pages it runs at baseVelocity as a continuous ticker.
// Adapted for this project: framer-motion (not motion/react), local cn, JSX.
// Original concept: magicui.design (whyismynamerudy).
import React, { useContext, useEffect, useRef, useState } from 'react'
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { cn } from '../../lib/cn.js'

export const wrap = (min, max, v) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

const ScrollVelocityContext = React.createContext(null)

export function ScrollVelocityContainer({ children, className, ...props }) {
  const { scrollY } = useScroll()
  const scrollVelocity = useVelocity(scrollY)
  const smooth = useSpring(scrollVelocity, { damping: 50, stiffness: 400 })
  const velocityFactor = useTransform(smooth, (v) => {
    const sign = v < 0 ? -1 : 1
    return sign * Math.min(5, (Math.abs(v) / 1000) * 5)
  })
  return (
    <ScrollVelocityContext.Provider value={velocityFactor}>
      <div className={cn('relative w-full', className)} {...props}>{children}</div>
    </ScrollVelocityContext.Provider>
  )
}

export function ScrollVelocityRow(props) {
  const shared = useContext(ScrollVelocityContext)
  if (shared) return <ScrollVelocityRowImpl {...props} velocityFactor={shared} />
  return <ScrollVelocityRowLocal {...props} />
}

function ScrollVelocityRowImpl({
  children,
  baseVelocity = 5,
  direction = 1,
  className,
  velocityFactor,
  scrollReactivity = true,
  ...props
}) {
  const containerRef = useRef(null)
  const blockRef = useRef(null)
  const [numCopies, setNumCopies] = useState(1)

  const baseX = useMotionValue(0)
  const baseDirectionRef = useRef(direction >= 0 ? 1 : -1)
  const currentDirectionRef = useRef(direction >= 0 ? 1 : -1)
  const unitWidth = useMotionValue(0)

  const isInViewRef = useRef(true)
  const isPageVisibleRef = useRef(true)
  const prefersReducedMotionRef = useRef(false)

  useEffect(() => {
    const container = containerRef.current
    const block = blockRef.current
    let ro = null, io = null, mq = null
    const handleVisibility = () => { isPageVisibleRef.current = document.visibilityState === 'visible' }
    const handlePRM = () => { if (mq) prefersReducedMotionRef.current = mq.matches }

    if (container && block) {
      const updateSizes = () => {
        const cw = container.offsetWidth || 0
        const bw = block.scrollWidth || 0
        unitWidth.set(bw)
        const next = bw > 0 ? Math.max(3, Math.ceil(cw / bw) + 2) : 1
        setNumCopies((prev) => (prev === next ? prev : next))
      }
      updateSizes()
      ro = new ResizeObserver(updateSizes); ro.observe(container); ro.observe(block)
      io = new IntersectionObserver(([entry]) => { isInViewRef.current = entry.isIntersecting }); io.observe(container)
      document.addEventListener('visibilitychange', handleVisibility, { passive: true }); handleVisibility()
      mq = window.matchMedia('(prefers-reduced-motion: reduce)'); mq.addEventListener('change', handlePRM); handlePRM()
    }
    return () => {
      ro?.disconnect(); io?.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
      mq?.removeEventListener('change', handlePRM)
    }
  }, [children, unitWidth])

  const x = useTransform([baseX, unitWidth], ([v, bw]) => {
    const width = Number(bw) || 1
    return `${-wrap(0, width, Number(v) || 0)}px`
  })

  useAnimationFrame((_, delta) => {
    if (!isInViewRef.current || !isPageVisibleRef.current) return
    if (prefersReducedMotionRef.current) return
    const dt = delta / 1000
    const vf = scrollReactivity ? velocityFactor.get() : 0
    const absVf = Math.min(5, Math.abs(vf))
    const speedMultiplier = 1 + absVf
    if (absVf > 0.1) {
      const scrollDir = vf >= 0 ? 1 : -1
      currentDirectionRef.current = baseDirectionRef.current * scrollDir
    }
    const bw = unitWidth.get() || 0
    if (bw <= 0) return
    const pps = (bw * baseVelocity) / 100
    baseX.set(baseX.get() + currentDirectionRef.current * pps * speedMultiplier * dt)
  })

  return (
    <div ref={containerRef} className={cn('w-full overflow-hidden whitespace-nowrap', className)} {...props}>
      <motion.div className="inline-flex transform-gpu items-center will-change-transform select-none" style={{ x }}>
        {Array.from({ length: numCopies }).map((_, i) => (
          <div key={i} ref={i === 0 ? blockRef : null} aria-hidden={i !== 0} className="inline-flex shrink-0 items-center">
            {children}
          </div>
        ))}
      </motion.div>
    </div>
  )
}

function ScrollVelocityRowLocal(props) {
  const { scrollY } = useScroll()
  const v = useVelocity(scrollY)
  const smooth = useSpring(v, { damping: 50, stiffness: 400 })
  const factor = useTransform(smooth, (val) => {
    const sign = val < 0 ? -1 : 1
    return sign * Math.min(5, (Math.abs(val) / 1000) * 5)
  })
  return <ScrollVelocityRowImpl {...props} velocityFactor={factor} />
}
