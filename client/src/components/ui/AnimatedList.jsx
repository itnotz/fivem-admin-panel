// AnimatedList — reveals children in sequence (newest on top), each springing in.
// Adapted for this project: framer-motion (not motion/react), local cn util, JSX.
// Original concept: magicui.design (dillionverma).
import React, { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '../../lib/cn.js'

export function AnimatedListItem({ children }) {
  const animations = {
    initial: { scale: 0.8, opacity: 0 },
    animate: { scale: 1, opacity: 1, originY: 0 },
    exit: { scale: 0.8, opacity: 0 },
    transition: { type: 'spring', stiffness: 350, damping: 40 },
  }
  return (
    <motion.div {...animations} layout className="mx-auto w-full">
      {children}
    </motion.div>
  )
}

export function AnimatedList({ children, className, delay = 800, ...props }) {
  const [index, setIndex] = useState(0)
  const childrenArray = useMemo(() => React.Children.toArray(children), [children])

  useEffect(() => {
    if (index >= childrenArray.length - 1) return
    const timeout = setTimeout(() => setIndex((prev) => prev + 1), delay)
    return () => clearTimeout(timeout)
  }, [index, delay, childrenArray.length])

  // Reset when the source list shrinks (e.g. data refetch).
  useEffect(() => {
    if (index > childrenArray.length - 1) setIndex(Math.max(0, childrenArray.length - 1))
  }, [childrenArray.length, index])

  const itemsToShow = useMemo(
    () => childrenArray.slice(0, index + 1).reverse(),
    [index, childrenArray]
  )

  return (
    <div className={cn('flex flex-col items-center gap-2.5', className)} {...props}>
      <AnimatePresence>
        {itemsToShow.map((item) => (
          <AnimatedListItem key={item.key}>{item}</AnimatedListItem>
        ))}
      </AnimatePresence>
    </div>
  )
}
