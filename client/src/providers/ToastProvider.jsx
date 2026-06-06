import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react'

const ToastContext = createContext(null)

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}
const TONE = {
  success: 'text-success',
  error: 'text-danger',
  warning: 'text-warning',
  info: 'text-accent',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message, opts = {}) => {
    const id = ++idRef.current
    const t = { id, message, type: opts.type || 'info', title: opts.title, duration: opts.duration ?? 4200 }
    setToasts((list) => [...list, t])
    if (t.duration > 0) setTimeout(() => dismiss(id), t.duration)
    return id
  }, [dismiss])

  // Convenience helpers
  toast.success = (m, o) => toast(m, { ...o, type: 'success' })
  toast.error = (m, o) => toast(m, { ...o, type: 'error' })
  toast.warning = (m, o) => toast(m, { ...o, type: 'warning' })
  toast.info = (m, o) => toast(m, { ...o, type: 'info' })

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed top-4 right-4 z-[2000] flex flex-col gap-2.5 w-[min(92vw,360px)] pointer-events-none">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = ICONS[t.type] || Info
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="glass-strong pointer-events-auto rounded-2xl shadow-lg px-3.5 py-3 flex items-start gap-3"
              >
                <Icon className={`size-5 shrink-0 mt-0.5 ${TONE[t.type]}`} strokeWidth={2.2} />
                <div className="min-w-0 flex-1">
                  {t.title && <div className="text-[13px] font-semibold text-ink leading-tight">{t.title}</div>}
                  <div className="text-[13px] text-ink-2 leading-snug break-words">{t.message}</div>
                </div>
                <button
                  onClick={() => dismiss(t.id)}
                  className="shrink-0 text-ink-3 hover:text-ink transition-colors -mr-1 -mt-0.5 p-1 rounded-lg hover:bg-hover"
                  aria-label="Dismiss"
                >
                  <X className="size-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
