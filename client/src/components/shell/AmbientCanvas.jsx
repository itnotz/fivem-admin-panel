import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'

/**
 * GPU-light ambient three.js background. Lazy-loaded; capped to ~30fps; pauses
 * when the tab is hidden or the canvas scrolls offscreen; fully disposes on
 * unmount. Falls back to a static CSS gradient on reduced-motion or no-WebGL.
 *
 * @param variant 'login' | 'dashboard'  — controls density/intensity
 */
export function AmbientCanvas({ variant = 'login', className = '' }) {
  const containerRef = useRef(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (reduced) return
    const container = containerRef.current
    if (!container) return

    let renderer, scene, camera, points, geometry, material
    let raf = 0
    let onscreen = true
    let disposed = false
    let lastT = 0
    const fpsInterval = 1000 / 30
    let io, ro
    const dense = variant === 'login'
    const COUNT = dense ? 850 : 420

    const isRunning = () => onscreen && !document.hidden && !disposed

    const loop = (t) => {
      if (!isRunning() || !renderer) return
      raf = requestAnimationFrame(loop)
      if (t - lastT < fpsInterval) return
      lastT = t
      points.rotation.y += 0.0006
      points.rotation.x += 0.0002
      renderer.render(scene, camera)
    }
    const resume = () => { if (isRunning() && renderer) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop) } }
    const onVisibility = () => resume()

    const start = async () => {
      let THREE
      try { THREE = await import('three') } catch { return }
      if (disposed) return

      const w = container.clientWidth || window.innerWidth
      const h = container.clientHeight || window.innerHeight
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' })
      } catch { return } // no WebGL → CSS fallback stays
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(w, h)
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s ease'
      container.appendChild(renderer.domElement)

      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100)
      camera.position.z = dense ? 18 : 22

      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0A84FF'
      const positions = new Float32Array(COUNT * 3)
      const spread = dense ? 34 : 40
      for (let i = 0; i < COUNT; i++) {
        positions[i * 3] = (Math.random() - 0.5) * spread
        positions[i * 3 + 1] = (Math.random() - 0.5) * spread
        positions[i * 3 + 2] = (Math.random() - 0.5) * spread
      }
      geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      material = new THREE.PointsMaterial({
        color: new THREE.Color(accent),
        size: dense ? 0.14 : 0.12,
        transparent: true,
        opacity: dense ? 0.9 : 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      points = new THREE.Points(geometry, material)
      scene.add(points)

      requestAnimationFrame(() => { if (renderer && !disposed) renderer.domElement.style.opacity = dense ? '1' : '0.55' })
      raf = requestAnimationFrame(loop)

      io = new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; resume() }, { threshold: 0.01 })
      io.observe(container)

      let resizeT
      ro = new ResizeObserver(() => {
        clearTimeout(resizeT)
        resizeT = setTimeout(() => {
          if (!renderer || disposed) return
          const nw = container.clientWidth, nh = container.clientHeight
          renderer.setSize(nw, nh)
          camera.aspect = nw / nh
          camera.updateProjectionMatrix()
        }, 150)
      })
      ro.observe(container)
    }

    document.addEventListener('visibilitychange', onVisibility)
    start()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
      io?.disconnect()
      ro?.disconnect()
      geometry?.dispose()
      material?.dispose()
      if (renderer) {
        renderer.dispose()
        renderer.forceContextLoss?.()
        renderer.domElement?.remove()
      }
    }
  }, [variant, reduced])

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{
        background:
          'radial-gradient(70% 60% at 50% 30%, var(--accent-soft) 0%, transparent 65%),' +
          'radial-gradient(50% 50% at 85% 80%, var(--purple-soft) 0%, transparent 60%)',
      }}
    />
  )
}
