/** Minimal centered loader shown while auth/permissions resolve. */
export default function FullScreenLoader({ label = 'Loading' }) {
  return (
    <div className="min-h-screen grid place-items-center bg-canvas text-ink-3">
      <div className="flex flex-col items-center gap-3">
        <div className="size-6 rounded-full border-2 border-line border-t-accent animate-spin-slow" />
        <div className="text-[13px]">{label}…</div>
      </div>
    </div>
  )
}
