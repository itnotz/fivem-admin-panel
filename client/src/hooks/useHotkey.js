import { useEffect } from 'react'

/**
 * Register a global keydown handler for a key combo.
 * @param {string} key   - e.g. 'k'
 * @param {(e: KeyboardEvent) => void} handler
 * @param {{ meta?: boolean, shift?: boolean, alt?: boolean, enabled?: boolean }} opts
 *        meta=true matches Cmd (mac) OR Ctrl (win/linux).
 */
export function useHotkey(key, handler, opts = {}) {
  const { meta = false, shift = false, alt = false, enabled = true } = opts
  useEffect(() => {
    if (!enabled) return
    const onKey = (e) => {
      if (e.key?.toLowerCase() !== key.toLowerCase()) return
      if (meta && !(e.metaKey || e.ctrlKey)) return
      if (!meta && (e.metaKey || e.ctrlKey)) return
      if (shift && !e.shiftKey) return
      if (alt && !e.altKey) return
      handler(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [key, handler, meta, shift, alt, enabled])
}

/** Debounce a fast-changing value (e.g. a search box). */
export { useDebounce } from './useDebounce.js'
