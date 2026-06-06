// Particles — lightweight mouse-reactive canvas particle field. No three.js.
// Adapted for this project: JSX, local cn util, accent-aware default colour,
// respects prefers-reduced-motion. Original concept: magicui.design.
import React, { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn.js'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'

function useMousePosition() {
  const [pos, setPos] = useState({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e) => setPos({ x: e.clientX, y: e.clientY })
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])
  return pos
}

function hexToRgb(hex) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// Resolve a CSS colour (hex, or a var() / token) down to a usable hex.
function resolveColor(color) {
  if (color && color.startsWith('#')) return color
  if (typeof window !== 'undefined') {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    if (v.startsWith('#')) return v
  }
  return '#7C5CFF'
}

export function Particles({
  className = '',
  quantity = 100,
  staticity = 50,
  ease = 50,
  size = 0.4,
  refresh = false,
  color,
  vx = 0,
  vy = 0,
  ...props
}) {
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const context = useRef(null)
  const circles = useRef([])
  const mousePosition = useMousePosition()
  const mouse = useRef({ x: 0, y: 0 })
  const canvasSize = useRef({ w: 0, h: 0 })
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
  const rafID = useRef(null)
  const resolved = useRef('#7C5CFF')

  useEffect(() => {
    if (reduced) return
    resolved.current = resolveColor(color)
    if (canvasRef.current) context.current = canvasRef.current.getContext('2d')
    initCanvas()
    animate()
    window.addEventListener('resize', initCanvas)
    return () => {
      if (rafID.current != null) cancelAnimationFrame(rafID.current)
      window.removeEventListener('resize', initCanvas)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, color])

  useEffect(() => { onMouseMove() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [mousePosition.x, mousePosition.y])
  useEffect(() => { if (!reduced) initCanvas() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [refresh])

  const initCanvas = () => { resizeCanvas(); drawParticles() }

  const onMouseMove = () => {
    if (!canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const { w, h } = canvasSize.current
    const x = mousePosition.x - rect.left - w / 2
    const y = mousePosition.y - rect.top - h / 2
    if (x < w / 2 && x > -w / 2 && y < h / 2 && y > -h / 2) { mouse.current.x = x; mouse.current.y = y }
  }

  const resizeCanvas = () => {
    if (!containerRef.current || !canvasRef.current || !context.current) return
    canvasSize.current.w = containerRef.current.offsetWidth
    canvasSize.current.h = containerRef.current.offsetHeight
    canvasRef.current.width = canvasSize.current.w * dpr
    canvasRef.current.height = canvasSize.current.h * dpr
    canvasRef.current.style.width = `${canvasSize.current.w}px`
    canvasRef.current.style.height = `${canvasSize.current.h}px`
    context.current.scale(dpr, dpr)
    circles.current = []
  }

  const circleParams = () => ({
    x: Math.floor(Math.random() * canvasSize.current.w),
    y: Math.floor(Math.random() * canvasSize.current.h),
    translateX: 0,
    translateY: 0,
    size: Math.floor(Math.random() * 2) + size,
    alpha: 0,
    targetAlpha: parseFloat((Math.random() * 0.6 + 0.1).toFixed(1)),
    dx: (Math.random() - 0.5) * 0.1,
    dy: (Math.random() - 0.5) * 0.1,
    magnetism: 0.1 + Math.random() * 4,
  })

  const drawCircle = (circle, update = false) => {
    if (!context.current) return
    const { x, y, translateX, translateY, size: s, alpha } = circle
    const rgb = hexToRgb(resolved.current)
    context.current.translate(translateX, translateY)
    context.current.beginPath()
    context.current.arc(x, y, s, 0, 2 * Math.PI)
    context.current.fillStyle = `rgba(${rgb.join(', ')}, ${alpha})`
    context.current.fill()
    context.current.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!update) circles.current.push(circle)
  }

  const clearContext = () => {
    context.current?.clearRect(0, 0, canvasSize.current.w, canvasSize.current.h)
  }

  const drawParticles = () => {
    clearContext()
    for (let i = 0; i < quantity; i++) drawCircle(circleParams())
  }

  const remap = (value, s1, e1, s2, e2) => {
    const r = ((value - s1) * (e2 - s2)) / (e1 - s1) + s2
    return r > 0 ? r : 0
  }

  const animate = () => {
    clearContext()
    circles.current.forEach((circle, i) => {
      const edge = [
        circle.x + circle.translateX - circle.size,
        canvasSize.current.w - circle.x - circle.translateX - circle.size,
        circle.y + circle.translateY - circle.size,
        canvasSize.current.h - circle.y - circle.translateY - circle.size,
      ]
      const closestEdge = edge.reduce((a, b) => Math.min(a, b))
      const remapEdge = parseFloat(remap(closestEdge, 0, 20, 0, 1).toFixed(2))
      if (remapEdge > 1) {
        circle.alpha += 0.02
        if (circle.alpha > circle.targetAlpha) circle.alpha = circle.targetAlpha
      } else {
        circle.alpha = circle.targetAlpha * remapEdge
      }
      circle.x += circle.dx + vx
      circle.y += circle.dy + vy
      circle.translateX += (mouse.current.x / (staticity / circle.magnetism) - circle.translateX) / ease
      circle.translateY += (mouse.current.y / (staticity / circle.magnetism) - circle.translateY) / ease
      drawCircle(circle, true)
      if (
        circle.x < -circle.size || circle.x > canvasSize.current.w + circle.size ||
        circle.y < -circle.size || circle.y > canvasSize.current.h + circle.size
      ) {
        circles.current.splice(i, 1)
        drawCircle(circleParams())
      }
    })
    // keep population at target
    while (circles.current.length < quantity) drawCircle(circleParams())
    rafID.current = requestAnimationFrame(animate)
  }

  return (
    <div ref={containerRef} aria-hidden className={cn('pointer-events-none', className)} {...props}>
      <canvas ref={canvasRef} className="size-full" />
    </div>
  )
}
