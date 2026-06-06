import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { Button } from './Button.jsx'

const overlayMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.18 },
}

/** Centered modal dialog (Radix Dialog + framer-motion). */
export function Modal({ open, onOpenChange, title, description, children, footer, className, size = 'md' }) {
  const maxW = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl' }[size]
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div {...overlayMotion} className="fixed inset-0 z-[1000] bg-black/45 backdrop-blur-sm" />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount onOpenAutoFocus={(e) => e.preventDefault()}>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 6 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className={cn(
                  'fixed left-1/2 top-1/2 z-[1001] -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)]',
                  'glass-strong rounded-2xl shadow-lg p-5 max-h-[88vh] overflow-y-auto', maxW, className
                )}
              >
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="min-w-0">
                    {title
                      ? <Dialog.Title className="text-[16px] font-bold text-ink tracking-tight">{title}</Dialog.Title>
                      : <Dialog.Title className="sr-only">Dialog</Dialog.Title>}
                    {description && <Dialog.Description className="text-[12.5px] text-ink-3 mt-1">{description}</Dialog.Description>}
                  </div>
                  <Dialog.Close asChild>
                    <button className="shrink-0 grid place-items-center size-7 rounded-lg text-ink-3 hover:text-ink hover:bg-hover transition-colors" aria-label="Close">
                      <X className="size-4" />
                    </button>
                  </Dialog.Close>
                </div>
                {children}
                {footer && <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-line">{footer}</div>}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

/** Right-side sliding sheet / drawer. */
export function Sheet({ open, onOpenChange, title, aside, children, footer, className }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div {...overlayMotion} className="fixed inset-0 z-[1000] bg-black/40 backdrop-blur-sm" />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount onOpenAutoFocus={(e) => e.preventDefault()}>
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                className={cn(
                  'fixed right-0 top-0 bottom-0 z-[1001] w-[min(92vw,460px)] flex flex-col',
                  'glass-strong border-l border-line shadow-lg', className
                )}
              >
                <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-line shrink-0">
                  <Dialog.Title className={title ? 'text-[15px] font-bold text-ink' : 'sr-only'}>{title || 'Sheet'}</Dialog.Title>
                  <div className="flex items-center gap-2">
                    {aside}
                    <Dialog.Close asChild>
                      <button className="grid place-items-center size-7 rounded-lg text-ink-3 hover:text-ink hover:bg-hover transition-colors" aria-label="Close">
                        <X className="size-4" />
                      </button>
                    </Dialog.Close>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-5">{children}</div>
                {footer && <div className="px-5 py-3.5 border-t border-line shrink-0 flex gap-2">{footer}</div>}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

/** Confirmation dialog built on Modal. */
export function ConfirmDialog({ open, onOpenChange, title = 'Are you sure?', message, confirmLabel = 'Confirm', tone = 'danger', onConfirm, busy }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    >
      {message && <p className="text-[13px] text-ink-2 leading-relaxed">{message}</p>}
    </Modal>
  )
}
